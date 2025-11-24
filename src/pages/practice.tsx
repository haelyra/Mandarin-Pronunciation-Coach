import * as React from "react";
import { useState } from "react";
import MicRecorder from "../components/MicRecorder";
import { AttemptResponse } from "../lib/postAttempt";

export default function PracticePage() {
  const [selectedSyllableId, setSelectedSyllableId] = useState("zhang4");
  const [results, setResults] = useState<AttemptResponse[]>([]);

  const handleResult = (result: AttemptResponse) => {
    setResults((prev) => [result, ...prev].slice(0, 5)); // Keep last 5 results
  };

  const syllableOptions = [
    { id: "zhang4", label: "zhāng (张)" },
    { id: "shi4", label: "shì (是)" },
    { id: "zhi1", label: "zhī (知)" },
    { id: "ma1", label: "mā (妈)" },
    { id: "ni3", label: "nǐ (你)" },
    { id: "hao3", label: "hǎo (好)" },
  ];

  const feedbackMap: Record<string, string> = {
    zhang4: "Your pronunciation of zhāng is a little off. zh is not like the English 'j'—it's more like the 'j' in 'judge' but with your tongue curled back. And the -ang is a deeper, more open 'ahng,' similar to the vowel in 'song' but without the nasal 'ng' dominating.",
    shi4: "Your pronunciation of shì is a little off. Mandarin sh is a heavier, deeper 'sh' than English—curl your tongue slightly back. The vowel is like the 'er' in stir but shorter and tighter.",
    zhi1: "Your pronunciation of zhī is a little off. Keep the tongue curled back for zh, and remember the vowel is not 'ee'—it's more like the vowel in 'buzz' but with lips relaxed and the tongue high.",
    ma1: "Your pronunciation of mā is a little off. The first tone should be high and steady, like singing one note. The 'a' is like the 'a' in 'spa'—open and relaxed.",
    ni3: "Your pronunciation of nǐ is a little off. Don't say 'knee'—keep the 'i' shorter and more relaxed. For the third tone, dip your pitch slightly and rise a bit—but lightly, not dramatically.",
    hao3: "Your pronunciation of hǎo is a little off. Mandarin h is slightly rougher—like you're gently fogging up a mirror. The third tone should dip and rise. And the vowel is not English 'how'; it's more like 'haow' with an open 'a.'",
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            Mandarin Pronunciation Practice
          </h1>
          <p className="text-gray-600">
            Select a syllable and practice your pronunciation
          </p>
        </div>

        {/* Main Content */}
        <div className="space-y-6">
          {/* Syllable Selector */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <label
              htmlFor="syllable-select"
              className="block text-sm font-medium text-gray-700 mb-3"
            >
              Choose a syllable to practice:
            </label>
            <select
              id="syllable-select"
              value={selectedSyllableId}
              onChange={(e) => setSelectedSyllableId(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            >
              {syllableOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Microphone Recorder */}
          <MicRecorder
            syllableId={selectedSyllableId}
            onResult={handleResult}
          />

          {/* Pronunciation Feedback - Only shows after evaluation */}
          {results.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900 mb-3">
                Feedback
              </h2>
              <p className="text-gray-700 leading-relaxed">
                {feedbackMap[selectedSyllableId] || "Select a syllable to see pronunciation tips."}
              </p>
            </div>
          )}

          {/* Results History */}
          {results.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                Recent Attempts
              </h2>
              <div className="space-y-3">
                {results.map((result, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <div className="text-2xl">🎤</div>
                      <div>
                        <p className="text-sm font-medium text-gray-700">
                          Attempt #{results.length - index}
                        </p>
                        {result.segmentScore !== undefined &&
                          result.toneScore !== undefined && (
                            <p className="text-xs text-gray-500">
                              Segment: {(result.segmentScore * 100).toFixed(0)}%
                              • Tone: {(result.toneScore * 100).toFixed(0)}%
                            </p>
                          )}
                      </div>
                    </div>
                    {result.overallScore !== undefined && (
                      <div className="text-right">
                        <p
                          className={`text-xl font-bold ${
                            result.overallScore >= 0.8
                              ? "text-green-600"
                              : result.overallScore >= 0.6
                              ? "text-yellow-600"
                              : "text-red-600"
                          }`}
                        >
                          {(result.overallScore * 100).toFixed(0)}%
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>Tip: Click "Start Recording", speak the syllable, then "Stop"</p>
        </div>
      </div>
    </div>
  );
}
