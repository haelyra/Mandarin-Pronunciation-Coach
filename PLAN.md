# Implementation Plan: Mandarin Pronunciation Coach

This plan outlines the steps to complete the pronunciation coach application, integrating all components into a working system.

## Current Status

✅ **Completed:**
- HelixDB schema (`db/schema.hx`) with nodes, edges, and vector types
- Basic HelixQL queries (`db/queries.hx`) for adding data
- **All required queries added** (AddAttemptWithEmbedding, GetReferenceEmbeddingsForSyllable, AddReferenceWithEmbedding, SearchSimilarReferences)
- Python embedding service (`python/embed_service.py`) with Wav2Vec2 model
- TypeScript embedding client (`src/lib/embedClient.ts`)
- React MicRecorder component (`src/components/MicRecorder.tsx`)
- Practice page UI (`src/pages/PracticePage.tsx`)

🚧 **To Do:**
- Data ingestion pipeline (syllables + reference audio)
- Next.js API routes
- Integration testing

---

## ⚠️ Important Schema & Query Alignment Notes

**Field Names:**
- Schema uses `identifier` (not `id`) for all INDEX fields
- All queries correctly use `identifier` in lookups and AddN calls
- ✅ **Verified:** Schema and queries are aligned

**Vector Operations:**
- `AddV<Type>(embedding)` - vector passed directly, not wrapped in object
- `SearchV<Type>(vector, limit)` - positional arguments (not named)
- Edge directions verified: `ReferenceClip -> Syllable`, `Attempt -> Syllable`, etc.

**Response Shape Handling:**
- Helix queries return structured objects, not raw arrays
- You'll need to extract `embedding: [F64]` arrays from responses
- **Action Required:** Inspect actual response structure and create helper function `extractEmbeddings()`

**Query Parameters:**
- `AddTone` accepts `label` parameter but schema field is `tone_label` - query handles mapping internally

---

## Phase 1: Data Ingestion

### 1.1 Add Missing HelixQL Queries

**File:** `db/queries.hx`

Add the following queries:

```hql
// Query to add an attempt with its embedding vector
QUERY AddAttemptWithEmbedding(
    attempt_id: String,
    user_id: String,
    syllable_id: String,
    embedding: [F64],
    segment_score: F64,
    tone_score: F64,
    overall_score: F64
) =>
    attempt <- AddN<Attempt>({
        identifier: attempt_id,
        user_id: user_id,
        syllable_id: syllable_id,
        segment_score: segment_score,
        tone_score: tone_score,
        overall_score: overall_score
    })
    user <- N<User>({identifier: user_id})
    syllable <- N<Syllable>({identifier: syllable_id})
    AddE<Attempt_of_User>::From(attempt)::To(user)
    AddE<Attempt_of_Syllable>::From(attempt)::To(syllable)
    embedding_vec <- AddV<AttemptEmbedding>(embedding)
    AddE<Attempt_to_Embedding>::From(attempt)::To(embedding_vec)
    RETURN attempt

// Query to find reference embeddings for a syllable
QUERY GetReferenceEmbeddingsForSyllable(syllable_id: String) =>
    syllable <- N<Syllable>({identifier: syllable_id})
    clips <- syllable::In<Reference_to_Syllable>
    embeddings <- clips::Out<Reference_to_Embedding>
    RETURN embeddings

// Query to add a reference clip with its embedding vector
QUERY AddReferenceWithEmbedding(
    clip_id: String,
    syllable_id: String,
    source: String,
    speaker_id: String,
    audio_path: String,
    embedding: [F64]
) =>
    clip <- AddN<ReferenceClip>({
        identifier: clip_id,
        syllable_id: syllable_id,
        source: source,
        speaker_id: speaker_id,
        audio_path: audio_path
    })
    syllable <- N<Syllable>({identifier: syllable_id})
    AddE<Reference_to_Syllable>::From(clip)::To(syllable)
    embedding_vec <- AddV<ReferenceEmbedding>(embedding)
    AddE<Reference_to_Embedding>::From(clip)::To(embedding_vec)
    RETURN clip

// Query to search for similar reference embeddings (vector similarity)
QUERY SearchSimilarReferences(query_embedding: [F64], limit: U32) =>
    results <- SearchV<ReferenceEmbedding>(query_embedding, limit)
    RETURN results
```

**⚠️ Important Notes:**
- Schema uses `identifier` (not `id`) for all INDEX fields - queries must match
- `AddV<Type>(embedding)` syntax - vector is passed directly, not wrapped in object
- `SearchV` syntax: `SearchV<Type>(vector, limit)` - positional arguments
- Response shape: Helix returns structured objects - you'll need to extract `embedding: [F64]` arrays from the response

**Action:**
- Open `db/queries.hx`
- Add the three queries above
- Redeploy Helix: `helix push dev`

### 1.2 Create Data Ingestion Script

**File:** `src/scripts/ingest-syllables.ts`

Create a script to populate the database with:
- Initial/Final/Tone components
- Syllables from `syllables.json`
- Mock reference clips (for now)

**Implementation:**
```typescript
import { HelixDB } from "helix-ts";
import syllablesData from "../../syllables.json";

async function main() {
  const client = new HelixDB("http://localhost:6969");

  // 1. Add tones (1-5)
  for (let i = 1; i <= 5; i++) {
    const labels = ["high", "rising", "dipping", "falling", "neutral"];
    await client.query("AddTone", { id: i, label: labels[i-1] });
    // Note: Schema field is `tone_label`, but query accepts `label` parameter
  }

  // 2. Add initials (hardcoded phonological features)
  // 3. Add finals (hardcoded phonological features)
  // 4. Add syllables from syllables.json
  // 5. Add mock reference clips for subset of syllables
}
```

**Action:**
- Create `src/scripts/ingest-syllables.ts`
- Implement initial/final/syllable insertion
- Add to package.json: `"ingest": "ts-node src/scripts/ingest-syllables.ts"`
- Run: `npm run ingest`

### 1.3 Create Reference Audio Ingestion Script

**File:** `src/scripts/ingest-reference-audio.py`

Create a Python script to:
- Read reference audio files from `samples/references/`
- Generate embeddings using the embedding service
- Insert ReferenceClip nodes + embeddings into Helix

**Implementation:**
```python
import requests
import json
from pathlib import Path

EMBED_SERVICE = "http://localhost:8000"
HELIX_URL = "http://localhost:6969"

def process_reference_audio(audio_path, syllable_id):
    # 1. Read audio file
    with open(audio_path, 'rb') as f:
        audio_data = f.read()
    
    # 2. POST to /embed endpoint
    files = {'file': ('audio.wav', audio_data, 'audio/wav')}
    embed_response = requests.post(f"{EMBED_SERVICE}/embed", files=files)
    embedding = embed_response.json()['embedding']
    
    # 3. Call Helix query to insert ReferenceClip + embedding
    clip_id = f"ref_{syllable_id}_{Path(audio_path).stem}"
    helix_payload = {
        "clip_id": clip_id,
        "syllable_id": syllable_id,
        "source": "manual",
        "speaker_id": "default",
        "audio_path": str(audio_path),
        "embedding": embedding
    }
    helix_response = requests.post(
        f"{HELIX_URL}/AddReferenceWithEmbedding",
        json=helix_payload
    )
    return helix_response.json()
```

**Action:**
- Create Python script
- Process reference audio files (or generate synthetic ones for testing)
- Store embeddings in HelixDB

---

## Phase 2: Backend API Implementation

### 2.1 Set Up Next.js

**Actions:**
- Install Next.js: `npm install next`
- Create Next.js config: `next.config.js`
- Add scripts to `package.json`:
  ```json
  "dev": "next dev",
  "build": "next build",
  "start": "next start"
  ```
- Create `app/` or `pages/` directory structure

### 2.2 Implement `/api/attempt` Route

**File:** `app/api/attempt/route.ts` (App Router) OR `pages/api/attempt.ts` (Pages Router)

**Implementation Flow:**

```typescript
import { NextRequest, NextResponse } from "next/server";
import { HelixDB } from "helix-ts";
import { getAudioEmbedding } from "@/lib/embedClient";

export async function POST(request: NextRequest) {
  try {
    // 1. Parse FormData
    const formData = await request.formData();
    const audioFile = formData.get("audio") as File;
    const syllableId = formData.get("syllableId") as string;

    // 2. Validate inputs
    if (!audioFile || !syllableId) {
      return NextResponse.json(
        { error: "Missing audio or syllableId" },
        { status: 400 }
      );
    }

    // 3. Convert File to Buffer
    const arrayBuffer = await audioFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 4. Get embedding from Python service
    const embedding = await getAudioEmbedding(buffer);

    // 5. Connect to Helix
    const helix = new HelixDB("http://localhost:6969");

    // 6. Get reference embeddings for target syllable
    const refs = await helix.query("GetReferenceEmbeddingsForSyllable", {
      syllable_id: syllableId
    });

    // 7. Extract embedding arrays from Helix response
    // Response shape may be: { data: { embeddings: [{ embedding: [F64] }] } }
    // or similar - inspect actual response structure first!
    const refEmbeddings = extractEmbeddings(refs); // Helper function needed

    // 8. Compute similarity scores
    const scores = computeSimilarityScores(embedding, refEmbeddings);

    // 9. Insert attempt into Helix
    const attemptId = `attempt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    await helix.query("AddAttemptWithEmbedding", {
      attempt_id: attemptId,
      user_id: "default_user", // TODO: implement auth
      syllable_id: syllableId,
      embedding: embedding,
      segment_score: scores.segmentScore,
      tone_score: scores.toneScore,
      overall_score: scores.overallScore
    });

    // 10. Return scores to frontend
    return NextResponse.json({
      overallScore: scores.overallScore,
      segmentScore: scores.segmentScore,
      toneScore: scores.toneScore,
      attemptId: attemptId
    });

  } catch (error) {
    console.error("Error processing attempt:", error);
    return NextResponse.json(
      { error: "Failed to process attempt" },
      { status: 500 }
    );
  }
}

function computeSimilarityScores(embedding: number[], references: any) {
  // Compute cosine similarity between user embedding and references
  // For now, return mock scores
  return {
    segmentScore: 0.85,
    toneScore: 0.78,
    overallScore: 0.815
  };
}
```

**Action:**
- Create the API route file
- Implement similarity computation (cosine similarity)
- **Add helper function to extract embeddings from Helix response:**
  ```typescript
  function extractEmbeddings(helixResponse: any): number[][] {
    // Inspect actual response structure and extract embedding arrays
    // Example: return helixResponse.data.embeddings.map((e: any) => e.embedding);
    // Or: return helixResponse.embeddings.map((e: any) => e.embedding);
    // Log helixResponse first to see actual structure!
  }
  ```
- Test with curl or Postman

### 2.3 Implement Similarity Computation

**File:** `src/lib/similarity.ts`

```typescript
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error("Vectors must have same dimension");
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function computeAttemptScore(
  attemptEmbedding: number[],
  referenceEmbeddings: number[][]
): { segmentScore: number; toneScore: number; overallScore: number } {
  // Find best match among references
  const similarities = referenceEmbeddings.map(ref =>
    cosineSimilarity(attemptEmbedding, ref)
  );

  const maxSimilarity = Math.max(...similarities);

  // For now, use same similarity for both scores
  // TODO: Train separate tone classifier
  const segmentScore = maxSimilarity;
  const toneScore = maxSimilarity * 0.9; // Mock tone score
  const overallScore = (segmentScore + toneScore) / 2;

  return { segmentScore, toneScore, overallScore };
}
```

**Action:**
- Create similarity computation utilities
- Integrate into `/api/attempt` route

---

## Phase 3: Integration & Testing

### 3.1 Start All Services

```bash
# Terminal 1: Start HelixDB
./check-docker.sh

# Terminal 2: Start Python embedding service
cd python
source venv/bin/activate
uvicorn embed_service:app --host 0.0.0.0 --port 8000 --reload

# Terminal 3: Start Next.js dev server
npm run dev
```

### 3.2 Test Complete Flow

1. **Test embedding service:**
   ```bash
   npm run helix:embed:test
   ```

2. **Test API route:**
   - Open browser to `http://localhost:3000/practice`
   - Select a syllable
   - Click "Start Recording"
   - Speak into microphone
   - Click "Stop"
   - Verify score appears

3. **Verify HelixDB data:**
   - Check that Attempt nodes are created
   - Check that embeddings are stored
   - Run test queries

### 3.3 Debug Common Issues

**Issue: "Embedding service not ready"**
- Solution: Ensure Python service is running on port 8000
- Check: `curl http://localhost:8000/health`

**Issue: "Model not found"**
- Solution: Download Wav2Vec2 model (first run takes time)
- Check Python service logs

**Issue: "Query not found"**
- Solution: Ensure queries are in `db/queries.hx`
- Redeploy: `helix push dev`

**Issue: "CORS error"**
- Solution: Add CORS middleware to Next.js (already in Python service)

---

## Phase 4: Enhancements (Optional)

### 4.1 Add User Authentication
- Install NextAuth.js
- Update schema with proper user management
- Track attempts per user

### 4.2 Add Reference Audio Collection
- Record or download reference audio for all syllables
- Process and store embeddings
- Use real audio instead of mock data

### 4.3 Implement Progress Dashboard
- Create `/api/progress` route
- Query Helix for user statistics
- Display weak areas by initial/final/tone

### 4.4 Add Confusion Detection
- Identify which syllables user confuses
- Use vector search to find nearest wrong syllables
- Provide targeted practice suggestions

### 4.5 Deploy to Production
- Set up Docker Compose for all services
- Configure environment variables
- Deploy to cloud (Vercel + Railway/Render)

---

## File Structure Summary

```
.
├── db/
│   ├── schema.hx              ✅ Done
│   └── queries.hx             🚧 Add queries
├── python/
│   ├── embed_service.py       ✅ Done
│   └── requirements.txt       ✅ Done
├── src/
│   ├── components/
│   │   └── MicRecorder.tsx    ✅ Done
│   ├── lib/
│   │   ├── embedClient.ts     ✅ Done
│   │   ├── postAttempt.ts     ✅ Done
│   │   └── similarity.ts      🚧 To create
│   ├── pages/
│   │   └── PracticePage.tsx   ✅ Done
│   └── scripts/
│       ├── ingest-syllables.ts     🚧 To create
│       └── ingest-reference-audio.py  🚧 To create
├── app/
│   └── api/
│       └── attempt/
│           └── route.ts       🚧 To create
├── samples/
│   └── references/            🚧 Add audio files
├── package.json               ✅ Updated
├── helix.toml                 ✅ Done
└── CLAUDE.md                  ✅ Done
```

---

## Next Immediate Steps

1. ✅ Add missing queries to `db/queries.hx`
2. ✅ Create similarity computation utility
3. ✅ Set up Next.js
4. ✅ Implement `/api/attempt` route
5. ✅ Create data ingestion script
6. ✅ Test end-to-end flow
