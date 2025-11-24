# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Mandarin pronunciation coaching application built with **HelixDB** - a graph + vector database. The system models Mandarin phonology (initials, finals, tones, syllables) as a graph, stores audio embeddings as vectors, and uses hybrid graph+vector queries to evaluate user pronunciation attempts against native reference clips.

## Core Architecture

### Database Layer (HelixDB)
- **Schema**: `db/schema.hx` - Defines node types (User, Syllable, Initial, Final, Tone, ReferenceClip, Attempt), edge types (relationships), and vector types (ReferenceEmbedding, AttemptEmbedding)
- **Queries**: `db/queries.hx` - HelixQL queries for adding/retrieving data
- **Config**: `helix.toml` - Project configuration pointing to `./db/` for queries

The data model represents:
- **Phonological structure**: Syllables decomposed into Initial (consonant) + Final (vowel) + Tone, with linguistic features (place, manner, aspiration, vowel height/backness, etc.)
- **Audio data**: ReferenceClip nodes linked to embeddings, Attempt nodes with scores
- **Relationships**: Graph edges connect syllables to their components, attempts to users/syllables, and clips to embeddings

### TypeScript Client Layer
- **SDK**: Uses `helix-ts` (v1.0.8) for database interaction
- **Test script**: `src/helix-test.ts` demonstrates query execution pattern

### Data Files
- `syllables.json` - Complete Mandarin syllable inventory organized by initial consonant

## Development Commands

### Running HelixDB

Start the local Helix server:
```bash
./check-docker.sh
```
This checks Docker status and runs `helix push dev` (configured for port 6969, debug mode).

Or manually:
```bash
helix push dev
```

### Running TypeScript Code

Execute the test script:
```bash
npx ts-node src/helix-test.ts
```

Build TypeScript:
```bash
npx tsc
```

## Key Implementation Patterns

### HelixQL Query Structure

**Adding nodes with relationships** (see `AddSyllable` in queries.hx):
```hql
syllable <- AddN<Syllable>({ ... })
initial <- N<Initial>({identifier: initial_id})
AddE<Syllable_to_Initial>::From(syllable)::To(initial)
```

**Traversing graph** (see `GetUserAttempts`):
```hql
attempts <- N<User>({identifier: user_id})::In<Attempt_of_User>
```

### TypeScript Client Pattern

```typescript
import { HelixDB } from "helix-ts";
const client = new HelixDB("http://localhost:6969");
const result = await client.query("QueryName", { param: value });
```

## Phonological Graph Structure

The graph models Mandarin phonology with these key relationships:
- Each **Syllable** has exactly one Initial, one Final, and one Tone
- **Initial** nodes store articulatory features (retroflex, aspirated, place, manner)
- **Final** nodes store vowel features (height, backness, rounded, nasal)
- **Tone** nodes numbered 1-5 (4 tones + neutral)

This structure enables queries like "find all syllables with retroflex initials" or "get attempts for syllables sharing the same final."

## Vector Embeddings

Two vector types:
- **ReferenceEmbedding**: Connected to ReferenceClip nodes via `Reference_to_Embedding` edges
- **AttemptEmbedding**: Connected to Attempt nodes via `Attempt_to_Embedding` edges

Embeddings enable similarity search between user attempts and native reference pronunciations, combined with graph traversal in a single HelixDB query.

## Workflow Pattern

1. **Ingest**: Parse syllable inventory, create Initial/Final/Tone/Syllable nodes with edges
2. **Add references**: Store reference audio clips and their embeddings
3. **User practice**:
   - User records attempt
   - Extract audio embedding
   - Create Attempt node + embedding
   - Query: vector similarity to reference + graph traversal to syllable structure
   - Return scores and confusion candidates
4. **Analytics**: Traverse from User → Attempt → Syllable → Initial/Final/Tone to aggregate performance by phonological category

## Configuration Notes

- **Local dev**: Port 6969, debug build mode
- **Docker**: Required for running HelixDB (uses container_runtime = "docker")
- **TypeScript**: Target ES2020, CommonJS modules, strict mode enabled
