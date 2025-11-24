/**
 * Client for the Python audio embedding service.
 * Sends audio files to the embed service and retrieves vector embeddings.
 */

const EMBED_SERVICE_URL = "http://localhost:8000";

/**
 * Response type for the embedding endpoint
 */
interface EmbeddingResponse {
  embedding: number[];
}

/**
 * Response type for the health check endpoint
 */
interface HealthResponse {
  status: string;
  model?: string;
}

/**
 * Get audio embedding from the Python embedding service.
 *
 * @param audioBuffer - Audio file contents as Buffer or ArrayBuffer
 * @returns Array of floats representing the audio embedding
 * @throws Error if the embedding service fails or is unreachable
 */
export async function getAudioEmbedding(
  audioBuffer: Buffer | ArrayBuffer
): Promise<number[]> {
  try {
    // Convert Buffer to Uint8Array for Blob compatibility
    // Blob accepts: Blob | ArrayBuffer | ArrayBufferView | string
    let blobPart: BlobPart;
    if (audioBuffer instanceof Buffer) {
      // Buffer is compatible with Blob, but TypeScript needs help
      blobPart = new Uint8Array(audioBuffer) as BlobPart;
    } else {
      blobPart = audioBuffer as BlobPart;
    }

    // Create FormData with the audio file
    // Note: The actual audio format (WebM) is preserved, not forced to WAV
    const formData = new FormData();
    const blob = new Blob([blobPart], { type: "audio/webm" }); // Preserve original format
    formData.append("file", blob, "audio.webm"); // Use .webm extension so server knows format

    // Make POST request to embedding service
    const response = await fetch(`${EMBED_SERVICE_URL}/embed`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Embedding service error (${response.status}): ${errorText}`
      );
    }

    // Parse JSON response
    const data = await response.json() as EmbeddingResponse;

    if (!data.embedding || !Array.isArray(data.embedding)) {
      throw new Error("Invalid response format: missing embedding array");
    }

    // Log embedding details for debugging
    console.log(`[EMBED_CLIENT] Generated embedding: length=${data.embedding.length}`);
    console.log(`[EMBED_CLIENT] First 5 values: [${data.embedding.slice(0, 5).join(', ')}]`);
    console.log(`[EMBED_CLIENT] Last 5 values: [${data.embedding.slice(-5).join(', ')}]`);
    
    // Check for all zeros (would indicate a problem)
    const sum = data.embedding.reduce((a, b) => a + Math.abs(b), 0);
    const max = Math.max(...data.embedding.map(Math.abs));
    const min = Math.min(...data.embedding.map(Math.abs));
    console.log(`[EMBED_CLIENT] Embedding stats: sum=${sum.toFixed(4)}, max=${max.toFixed(4)}, min=${min.toFixed(4)}`);
    
    if (sum === 0) {
      console.warn(`[EMBED_CLIENT] WARNING: Embedding is all zeros!`);
    }

    return data.embedding;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to get audio embedding: ${error.message}`);
    }
    throw new Error("Failed to get audio embedding: unknown error");
  }
}

/**
 * Check if the embedding service is healthy and ready.
 *
 * @returns true if service is healthy, false otherwise
 */
export async function checkEmbedServiceHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${EMBED_SERVICE_URL}/health`);
    if (!response.ok) return false;

    const data = await response.json() as HealthResponse;
    return data.status === "ok";
  } catch {
    return false;
  }
}

/**
 * Get information about the embedding service.
 *
 * @returns Service information including model name
 */
export async function getEmbedServiceInfo(): Promise<{
  status: string;
  model?: string;
}> {
  const response = await fetch(`${EMBED_SERVICE_URL}/health`);
  if (!response.ok) {
    throw new Error(`Service unreachable: ${response.status}`);
  }
  const data = await response.json() as HealthResponse;
  return data;
}
