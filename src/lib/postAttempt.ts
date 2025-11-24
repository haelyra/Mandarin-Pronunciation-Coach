export interface AttemptResponse {
  overallScore?: number;
  segmentScore?: number;
  toneScore?: number;
  [key: string]: any;
}

export async function postAttempt(
  file: File,
  syllableId: string
): Promise<AttemptResponse> {
  try {
    // Create FormData with audio file and syllable ID
    const formData = new FormData();
    formData.append("audio", file);
    formData.append("syllableId", syllableId);

    // Send POST request to API endpoint
    const response = await fetch("/api/attempt", {
      method: "POST",
      body: formData,
    });

    // Check if request was successful
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Failed to submit attempt (${response.status}): ${errorText}`
      );
    }

    // Parse and return JSON response
    const data = await response.json();
    return data as AttemptResponse;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Unknown error occurred while submitting attempt");
  }
}
