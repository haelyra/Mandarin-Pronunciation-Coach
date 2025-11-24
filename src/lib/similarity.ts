/**
 * Computes the cosine similarity between two vectors.
 *
 * @param a - First vector (array of numbers)
 * @param b - Second vector (array of numbers)
 * @returns Cosine similarity in range [-1, 1], or 0 if either vector has zero norm
 * @throws Error if vectors have different lengths
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(
      `Vector dimension mismatch: ${a.length} vs ${b.length}`
    );
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);

  // Handle zero norm case
  if (denominator === 0) {
    console.warn(`[SIMILARITY] Zero norm detected: normA=${normA}, normB=${normB}`);
    return 0;
  }

  const similarity = dotProduct / denominator;
  
  // Log if similarity is suspicious
  if (isNaN(similarity) || !isFinite(similarity)) {
    console.error(`[SIMILARITY] Invalid similarity: ${similarity}, dotProduct=${dotProduct}, denominator=${denominator}`);
  }

  return similarity;
}

/**
 * Computes pronunciation scores by comparing an attempt embedding
 * against multiple reference embeddings for the same syllable.
 *
 * Uses the maximum cosine similarity across all references to determine
 * how well the attempt matches native pronunciation.
 *
 * @param attemptEmbedding - The embedding vector from the user's pronunciation attempt
 * @param referenceEmbeddings - Array of embedding vectors from native speaker references
 * @returns Object containing segmentScore, toneScore, and overallScore (all in range [0, 1])
 */
export function computeAttemptScore(
  attemptEmbedding: number[],
  referenceEmbeddings: number[][]
): {
  segmentScore: number;
  toneScore: number;
  overallScore: number;
} {
  console.log(`[SIMILARITY] computeAttemptScore called`);
  console.log(`[SIMILARITY] Attempt embedding length: ${attemptEmbedding.length}`);
  console.log(`[SIMILARITY] Reference embeddings count: ${referenceEmbeddings.length}`);
  
  if (referenceEmbeddings.length === 0) {
    console.warn(`[SIMILARITY] No reference embeddings provided, returning zeros`);
    return {
      segmentScore: 0,
      toneScore: 0,
      overallScore: 0,
    };
  }

  // Log attempt embedding stats
  const attemptSum = attemptEmbedding.reduce((a, b) => a + Math.abs(b), 0);
  const attemptMax = Math.max(...attemptEmbedding.map(Math.abs));
  console.log(`[SIMILARITY] Attempt embedding stats: sum=${attemptSum.toFixed(4)}, max=${attemptMax.toFixed(4)}`);

  // Compute cosine similarity with each reference embedding
  const similarities = referenceEmbeddings.map((refEmbedding, idx) => {
    // Check dimension match
    if (refEmbedding.length !== attemptEmbedding.length) {
      console.error(`[SIMILARITY] Dimension mismatch for reference ${idx}: attempt=${attemptEmbedding.length}, ref=${refEmbedding.length}`);
      return -1; // Invalid similarity
    }
    
    const similarity = cosineSimilarity(attemptEmbedding, refEmbedding);
    console.log(`[SIMILARITY] Similarity with reference ${idx + 1}: ${similarity.toFixed(6)}`);
    return similarity;
  });

  // Find the maximum similarity (best match among references)
  const maxSimilarity = Math.max(...similarities);
  console.log(`[SIMILARITY] Maximum similarity: ${maxSimilarity.toFixed(6)}`);

  // Normalize to [0, 1] range (cosine similarity is in [-1, 1])
  // Most embeddings will be positive similarity, so we use max(0, similarity)
  const normalizedSimilarity = Math.max(0, maxSimilarity);
  console.log(`[SIMILARITY] Normalized similarity: ${normalizedSimilarity.toFixed(6)}`);

  // Segment score based on direct similarity
  const segmentScore = normalizedSimilarity;

  // Mock tone score (slightly lower than segment score)
  // TODO: Replace with actual tone classifier when available
  const toneScore = normalizedSimilarity * 0.9;

  // Overall score is average of both components
  const overallScore = (segmentScore + toneScore) / 2;

  console.log(`[SIMILARITY] Final scores: segment=${segmentScore.toFixed(4)}, tone=${toneScore.toFixed(4)}, overall=${overallScore.toFixed(4)}`);

  return {
    segmentScore: Math.round(segmentScore * 100) / 100,
    toneScore: Math.round(toneScore * 100) / 100,
    overallScore: Math.round(overallScore * 100) / 100,
  };
}
