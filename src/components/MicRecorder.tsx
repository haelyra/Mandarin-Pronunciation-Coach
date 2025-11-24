"use client";

import { useState, useRef } from "react";

interface MicRecorderProps {
  syllableId: string;
  onResult?: (result: {
    attemptId: string;
    overallScore: number;
    segmentScore: number;
    toneScore: number;
  }) => void;
}

type Status = "idle" | "recording" | "uploading" | "error" | "done";

export default function MicRecorder({ syllableId, onResult }: MicRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastScore, setLastScore] = useState<{
    overallScore: number;
    segmentScore: number;
    toneScore: number;
  } | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const dataAvailablePromiseRef = useRef<Promise<void> | null>(null);
  const dataAvailableResolveRef = useRef<(() => void) | null>(null);

  const startRecording = async () => {
    try {
      // Clear previous state
      setErrorMessage(null);
      setLastScore(null);
      chunksRef.current = [];

      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Create MediaRecorder with webm format if supported
      const options: MediaRecorderOptions = {};
      if (MediaRecorder.isTypeSupported("audio/webm")) {
        options.mimeType = "audio/webm";
      }

      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;

      // Collect audio data
      mediaRecorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
          console.log(`Data chunk received: ${event.data.size} bytes (total chunks: ${chunksRef.current.length})`);
          
          // Resolve promise if waiting for data
          if (dataAvailableResolveRef.current) {
            dataAvailableResolveRef.current();
            dataAvailableResolveRef.current = null;
          }
        }
      };

      // Handle recording stop
      mediaRecorder.onstop = async () => {
        try {
          // Wait for final data chunk to be collected
          // Create a promise that resolves when data is available
          if (dataAvailableResolveRef.current) {
            await new Promise<void>((resolve) => {
              dataAvailableResolveRef.current = resolve;
            });
          }
          
          // Additional wait to ensure all data is processed
          await new Promise((resolve) => setTimeout(resolve, 200));

          // Stop all tracks
          if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
          }

          // Build blob from chunks
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
          
          // Validate blob is not empty
          if (blob.size === 0) {
            throw new Error("Recording is empty. Please try again.");
          }
          
          // Validate blob is large enough to be a valid WebM file (at least 1KB)
          if (blob.size < 1024) {
            console.warn(`Warning: Recording is very small (${blob.size} bytes). This might indicate incomplete recording.`);
            throw new Error(`Recording appears incomplete (only ${blob.size} bytes). Please record for at least 1 second and try again.`);
          }
          
          console.log(`Recording complete: ${blob.size} bytes, ${chunksRef.current.length} chunks`);
          
          const file = new File([blob], "attempt.webm", { type: blob.type });

          // Upload to backend
          setStatus("uploading");

          const formData = new FormData();
          formData.append("audio", file);
          formData.append("syllableId", syllableId);

          const response = await fetch("/api/attempt", {
            method: "POST",
            body: formData,
          });

          // Get response text first to check if it's valid JSON
          const responseText = await response.text();
          console.log(`API response status: ${response.status}`);
          console.log(`API response text (first 500 chars): ${responseText.substring(0, 500)}`);

          if (!response.ok) {
            // Try to parse as JSON, but handle non-JSON errors
            let errorData;
            try {
              errorData = JSON.parse(responseText);
            } catch (parseError) {
              // If response is not JSON, use the raw text
              console.error('Failed to parse error response as JSON:', parseError);
              console.error('Raw response:', responseText);
              throw new Error(`Server error (${response.status}): ${responseText.substring(0, 200)}`);
            }
            throw new Error(errorData.error || `Server error: ${response.status}`);
          }

          // Parse response as JSON
          let result;
          try {
            result = JSON.parse(responseText);
          } catch (parseError) {
            console.error('Failed to parse success response as JSON:', parseError);
            console.error('Raw response:', responseText);
            throw new Error(`Invalid JSON response from server: ${responseText.substring(0, 200)}`);
          }

          // Update UI with result
          const scores = {
            overallScore: result.overallScore,
            segmentScore: result.segmentScore,
            toneScore: result.toneScore,
          };

          setLastScore(scores);
          setStatus("done");

          // Call parent callback if provided
          if (onResult) {
            onResult({
              attemptId: result.attemptId,
              ...scores,
            });
          }

          // Reset to idle after 2 seconds
          setTimeout(() => {
            setStatus("idle");
          }, 2000);
        } catch (error) {
          setStatus("error");
          setErrorMessage(
            error instanceof Error ? error.message : "Failed to upload recording"
          );
        }
      };

      // Start recording with timeslice to ensure data is collected regularly
      // timeslice: request data every 100ms to avoid losing data
      mediaRecorder.start(100);
      setIsRecording(true);
      setStatus("recording");
    } catch (error) {
      setStatus("error");
      setErrorMessage(
        error instanceof Error
          ? `Microphone access error: ${error.message}`
          : "Failed to access microphone"
      );
    }
  };

  const stopRecording = async () => {
    if (mediaRecorderRef.current && isRecording) {
      // Create promise to wait for final data chunk
      const dataPromise = new Promise<void>((resolve) => {
        dataAvailableResolveRef.current = resolve;
      });
      
      // Request any remaining data before stopping
      try {
        mediaRecorderRef.current.requestData();
      } catch (e) {
        // requestData might fail if already stopped, ignore
        dataAvailableResolveRef.current = null;
      }
      
      // Wait for the data to be collected (with timeout)
      try {
        await Promise.race([
          dataPromise,
          new Promise((resolve) => setTimeout(resolve, 500)) // 500ms timeout
        ]);
      } catch (e) {
        // Ignore errors
      }
      
      // Stop the recorder
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const getStatusText = () => {
    switch (status) {
      case "idle":
        return "Ready to record";
      case "recording":
        return "Recording...";
      case "uploading":
        return "Uploading and analyzing...";
      case "done":
        return "Complete!";
      case "error":
        return `Error: ${errorMessage || "Unknown error"}`;
      default:
        return "";
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case "recording":
        return "text-red-600";
      case "uploading":
        return "text-blue-600";
      case "done":
        return "text-green-600";
      case "error":
        return "text-red-600";
      default:
        return "text-gray-600";
    }
  };

  return (
    <div className="rounded-xl border border-gray-200 p-4 bg-white shadow-sm flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-medium text-gray-700">Target Syllable</h3>
          <p className="text-2xl font-bold text-gray-900">{syllableId}</p>
        </div>
        {lastScore !== null && (
          <div className="text-right">
            <p className="text-xs text-gray-500">Overall Score</p>
            <p className="text-2xl font-bold text-green-600">
              {Math.round(lastScore.overallScore * 100)}
            </p>
          </div>
        )}
      </div>

      {/* Status */}
      <div className={`text-sm font-medium ${getStatusColor()}`}>
        {getStatusText()}
      </div>

      {/* Detailed Scores */}
      {lastScore && (
        <div className="grid grid-cols-3 gap-2 p-3 bg-gray-50 rounded-lg">
          <div className="text-center">
            <p className="text-xs text-gray-500">Overall</p>
            <p className="text-lg font-semibold text-gray-900">
              {Math.round(lastScore.overallScore * 100)}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500">Segment</p>
            <p className="text-lg font-semibold text-gray-900">
              {Math.round(lastScore.segmentScore * 100)}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500">Tone</p>
            <p className="text-lg font-semibold text-gray-900">
              {Math.round(lastScore.toneScore * 100)}
            </p>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex gap-2">
        <button
          onClick={startRecording}
          disabled={isRecording || status === "uploading"}
          className={`
            flex-1 px-4 py-2 rounded-lg text-sm font-medium
            transition-colors
            ${
              isRecording || status === "uploading"
                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                : "bg-green-500 text-white hover:bg-green-600 active:bg-green-700"
            }
          `}
        >
          Start Recording
        </button>

        <button
          onClick={stopRecording}
          disabled={!isRecording}
          className={`
            flex-1 px-4 py-2 rounded-lg text-sm font-medium
            transition-colors
            ${
              !isRecording
                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                : "bg-red-500 text-white hover:bg-red-600 active:bg-red-700"
            }
          `}
        >
          Stop
        </button>
      </div>

      {/* Recording indicator */}
      {isRecording && (
        <div className="flex items-center gap-2 text-sm text-red-600">
          <div className="w-2 h-2 bg-red-600 rounded-full animate-pulse" />
          Recording in progress...
        </div>
      )}
    </div>
  );
}
