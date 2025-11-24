import type { NextApiRequest, NextApiResponse } from 'next';
import formidable from 'formidable';
import { promises as fs } from 'fs';
import { HelixDB } from 'helix-ts';
import { getAudioEmbedding } from '../../lib/embedClient';
import { computeAttemptScore } from '../../lib/similarity';

// Disable body parser to handle FormData
export const config = {
  api: {
    bodyParser: false,
  },
};

interface AttemptResponse {
  overallScore: number;
  segmentScore: number;
  toneScore: number;
  attemptId: string;
  message?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<AttemptResponse | { error: string }>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Parse form data
    const form = formidable({ keepExtensions: true });
    const [fields, files] = await form.parse(req);

    // Extract syllableId and audio file
    const syllableId = Array.isArray(fields.syllableId)
      ? fields.syllableId[0]
      : fields.syllableId;

    const audioFile = Array.isArray(files.audio)
      ? files.audio[0]
      : files.audio;

    if (!syllableId || !audioFile) {
      return res.status(400).json({ error: 'Missing audio or syllableId' });
    }

    console.log(`Processing attempt for syllable: ${syllableId}`);
    console.log(`Audio file: ${audioFile.filepath}`);

    // Read audio file
    const audioBuffer = await fs.readFile(audioFile.filepath);

    // Get embedding from Python service
    console.log(`[ATTEMPT_API] Getting embedding from Python service...`);
    const embedding = await getAudioEmbedding(audioBuffer);
    console.log(`[ATTEMPT_API] Received embedding: length=${embedding.length}`);
    console.log(`[ATTEMPT_API] Embedding sample (first 10): [${embedding.slice(0, 10).map(v => v.toFixed(4)).join(', ')}]`);

    // Connect to HelixDB
    const helix = new HelixDB('http://localhost:6969');

    // Get reference embeddings for target syllable
    console.log(`Querying HelixDB for reference embeddings for syllable: ${syllableId}`);
    let refs;
    try {
      refs = await helix.query('GetReferenceEmbeddingsForSyllable', {
        syllable_id: syllableId,
      });
      console.log(`HelixDB query successful. Response type: ${typeof refs}, isArray: ${Array.isArray(refs)}`);
    } catch (helixError: any) {
      console.error('HelixDB query error:', helixError);
      console.error('Error details:', {
        message: helixError?.message,
        stack: helixError?.stack,
        response: helixError?.response,
        status: helixError?.status,
      });
      throw new Error(`HelixDB query failed: ${helixError?.message || String(helixError)}`);
    }

    // Extract embeddings from Helix response
    console.log(`[ATTEMPT_API] Extracting embeddings from Helix response...`);
    const refEmbeddings = extractEmbeddings(refs);
    console.log(`[ATTEMPT_API] Found ${refEmbeddings.length} reference embeddings for syllable ${syllableId}`);
    
    if (refEmbeddings.length === 0) {
      console.warn(`[ATTEMPT_API] WARNING: No reference embeddings found for syllable "${syllableId}"`);
      console.warn(`[ATTEMPT_API] This means scores will be 0. You need to ingest reference audio first.`);
      console.warn(`[ATTEMPT_API] Run: npm run ingest:refs`);
    }
    
    // Log details about each reference embedding
    refEmbeddings.forEach((refEmb, idx) => {
      console.log(`[ATTEMPT_API] Reference ${idx + 1}: length=${refEmb.length}`);
      if (refEmb.length > 0) {
        const sum = refEmb.reduce((a, b) => a + Math.abs(b), 0);
        const max = Math.max(...refEmb.map(Math.abs));
        console.log(`[ATTEMPT_API]   Reference ${idx + 1} stats: sum=${sum.toFixed(4)}, max=${max.toFixed(4)}`);
        console.log(`[ATTEMPT_API]   Reference ${idx + 1} sample (first 5): [${refEmb.slice(0, 5).map(v => v.toFixed(4)).join(', ')}]`);
      }
    });

    // Compute similarity scores
    console.log(`[ATTEMPT_API] Computing similarity scores...`);
    console.log(`[ATTEMPT_API] Attempt embedding length: ${embedding.length}`);
    console.log(`[ATTEMPT_API] Reference embeddings count: ${refEmbeddings.length}`);
    
    // TEMPORARILY USING MOCK SCORES - Comment out the mock section below to use real scoring
    // Real scoring code (commented out):
    /*
    // Check dimension match before computing
    if (refEmbeddings.length > 0 && refEmbeddings[0].length !== embedding.length) {
      console.error(`[ATTEMPT_API] ERROR: Dimension mismatch! Attempt: ${embedding.length}, Reference: ${refEmbeddings[0].length}`);
    }
    
    const scores = computeAttemptScore(embedding, refEmbeddings);
    console.log(`[ATTEMPT_API] Computed scores:`, scores);

    // Insert attempt into Helix
    const attemptId = `attempt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    console.log(`[ATTEMPT_API] Inserting attempt ${attemptId} into HelixDB`);
    try {
      await helix.query('AddAttemptWithEmbedding', {
        attempt_id: attemptId,
        user_id: 'default_user',
        syllable_id: syllableId,
        embedding: embedding,
        segment_score: scores.segmentScore,
        tone_score: scores.toneScore,
        overall_score: scores.overallScore,
      });
      console.log(`[ATTEMPT_API] Successfully inserted attempt ${attemptId}`);
    } catch (helixError: any) {
      console.error('[ATTEMPT_API] HelixDB insert error:', helixError);
      console.error('[ATTEMPT_API] Error type:', typeof helixError);
      console.error('[ATTEMPT_API] Error instanceof Error:', helixError instanceof Error);
      
      // Try to extract the actual error message
      let errorMessage = 'Unknown error';
      if (helixError instanceof Error) {
        errorMessage = helixError.message;
        // Check if the message contains the Graph error
        if (errorMessage.includes('Graph erro')) {
          // Try to extract more context from the error
          console.error('[ATTEMPT_API] Graph error detected, full message:', errorMessage);
        }
      } else if (typeof helixError === 'string') {
        errorMessage = helixError;
      } else if (helixError?.message) {
        errorMessage = helixError.message;
      }
      
      console.error('[ATTEMPT_API] Error message:', errorMessage);
      console.error('[ATTEMPT_API] Error stack:', helixError?.stack);
      console.error('[ATTEMPT_API] Error response:', helixError?.response);
      console.error('[ATTEMPT_API] Error status:', helixError?.status);
      
      // Don't fail the request if insert fails, but log it
      console.warn(`[ATTEMPT_API] Failed to insert attempt ${attemptId}, but continuing with response. Error: ${errorMessage}`);
    }

    console.log(`Attempt ${attemptId} completed with scores:`, scores);

    // Clean up temp file
    await fs.unlink(audioFile.filepath);

    return res.status(200).json({
      ...scores,
      attemptId,
    });
    */

    // Mock scores for testing
    const mockScores = generateMockScores();
    const mockAttemptId = `attempt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    console.log(`[ATTEMPT_API] Using mock scores for attempt ${mockAttemptId}:`, mockScores);

    // Clean up temp file
    await fs.unlink(audioFile.filepath);

    return res.status(200).json({
      ...mockScores,
      attemptId: mockAttemptId,
      message: 'Mock scoring (real scoring disabled)',
    });
  } catch (error) {
    console.error('Error processing attempt:', error);
    console.error('Error type:', typeof error);
    console.error('Error instanceof Error:', error instanceof Error);
    if (error instanceof Error) {
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
    }
    
    // Ensure we always return valid JSON
    const errorMessage = error instanceof Error 
      ? error.message 
      : typeof error === 'string' 
        ? error 
        : 'Failed to process attempt';
    
    return res.status(500).json({
      error: errorMessage,
    });
  }
}

/**
 * Extract embedding arrays from HelixDB response.
 * HelixDB returns embeddings in a nested structure - this function extracts the actual arrays.
 */
function extractEmbeddings(helixResponse: any): number[][] {
  try {
    // Log response structure for debugging (remove in production)
    console.log('[EXTRACT_EMBEDDINGS] Helix response structure:', JSON.stringify(helixResponse, null, 2).substring(0, 1000));
    console.log('[EXTRACT_EMBEDDINGS] Response type:', typeof helixResponse);
    console.log('[EXTRACT_EMBEDDINGS] Is array:', Array.isArray(helixResponse));

    // Handle different possible response structures
    if (Array.isArray(helixResponse)) {
      console.log('[EXTRACT_EMBEDDINGS] Response is array, length:', helixResponse.length);
      // If response is directly an array
      const extracted = helixResponse.map((item: any, idx: number) => {
        let emb: any;
        if (Array.isArray(item)) {
          emb = item;
          console.log(`[EXTRACT_EMBEDDINGS] Item ${idx}: direct array, length=${emb.length}`);
        } else if (item?.embedding) {
          emb = item.embedding;
          console.log(`[EXTRACT_EMBEDDINGS] Item ${idx}: item.embedding, length=${emb.length}`);
        } else if (item?.data?.embedding) {
          emb = item.data.embedding;
          console.log(`[EXTRACT_EMBEDDINGS] Item ${idx}: item.data.embedding, length=${emb.length}`);
        } else {
          emb = item;
          console.log(`[EXTRACT_EMBEDDINGS] Item ${idx}: using item directly, type=${typeof item}`);
        }
        return emb;
      }).filter((emb: any) => {
        const isValid = Array.isArray(emb) && emb.length > 0;
        if (!isValid) {
          console.warn(`[EXTRACT_EMBEDDINGS] Filtered out invalid embedding: isArray=${Array.isArray(emb)}, length=${emb?.length || 0}`);
        }
        return isValid;
      });
      console.log(`[EXTRACT_EMBEDDINGS] Extracted ${extracted.length} valid embeddings`);
      return extracted;
    }

    if (helixResponse?.data) {
      // If response has a data field
      const data = helixResponse.data;
      if (Array.isArray(data)) {
        return data.map((item: any) => item?.embedding || item).filter((emb: any) => Array.isArray(emb));
      }
      if (data?.embeddings && Array.isArray(data.embeddings)) {
        return data.embeddings.map((item: any) => item?.embedding || item).filter((emb: any) => Array.isArray(emb));
      }
    }

    if (helixResponse?.embeddings && Array.isArray(helixResponse.embeddings)) {
      return helixResponse.embeddings.map((item: any) => item?.embedding || item).filter((emb: any) => Array.isArray(emb));
    }

    // Fallback: try to find any array field
    for (const key in helixResponse) {
      if (Array.isArray(helixResponse[key])) {
        const arr = helixResponse[key];
        if (arr.length > 0 && Array.isArray(arr[0])) {
          return arr;
        }
        if (arr.length > 0 && arr[0]?.embedding) {
          return arr.map((item: any) => item.embedding);
        }
      }
    }

    console.warn('[EXTRACT_EMBEDDINGS] Could not extract embeddings from Helix response, returning empty array');
    console.warn('[EXTRACT_EMBEDDINGS] Response keys:', Object.keys(helixResponse || {}));
    return [];
  } catch (error) {
    console.error('[EXTRACT_EMBEDDINGS] Error extracting embeddings:', error);
    if (error instanceof Error) {
      console.error('[EXTRACT_EMBEDDINGS] Error message:', error.message);
      console.error('[EXTRACT_EMBEDDINGS] Error stack:', error.stack);
    }
    return [];
  }
}

// Mock scores function for testing when backend is unavailable
function generateMockScores(): {
  segmentScore: number;
  toneScore: number;
  overallScore: number;
} {
  // Generate realistic-looking random scores
  const segmentScore = 0.7 + Math.random() * 0.25; // 0.70-0.95
  const toneScore = 0.65 + Math.random() * 0.3; // 0.65-0.95
  const overallScore = (segmentScore + toneScore) / 2;

  return {
    segmentScore: Math.round(segmentScore * 100) / 100,
    toneScore: Math.round(toneScore * 100) / 100,
    overallScore: Math.round(overallScore * 100) / 100,
  };
}
