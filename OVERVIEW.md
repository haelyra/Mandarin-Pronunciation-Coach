
1. Data sources: full syllable set + native reference audio

1.1 Pinyin inventory & audio (for all syllables)

You want a canonical list of every valid Hanyu Pinyin syllable plus reference audio. Several sites give you this:
	•	Yabla Pinyin Chart – full table of Mandarin syllables, with audio in all four tones. ￼
	•	PurpleCulture Pinyin Chart – also claims to cover all valid Mandarin syllables, with audio and sample words. ￼
	•	StudyCLI Pinyin Chart – interactive chart + “cheat sheet” for all pinyin sounds. ￼
	•	YoYo Chinese Pinyin Chart – same idea; every possible sound with demo videos. ￼
	•	DigMandarin Pinyin Chart – audio + downloadable PDF. ￼

How to use them realistically in a hackathon:
	•	Use one chart (say PurpleCulture or Yabla) as your ground truth syllable inventory (pinyin + tone).
	•	For licensing safety, I’d model the full syllable set from their tables, but only download / use audio for a small subset or record your own reference clips following those syllables. That gives you full coverage in the graph even if you only have reference audio for, say, 100–200 high-value syllables.

1.2 Native corpora for embeddings / training

For the ML side and more robust acoustic patterns, you can pull from open speech corpora:
	•	AISHELL-1 – ~170–178 hours of high-fidelity Mandarin from 400 speakers, released under Apache 2.0 (very hackathon-friendly). ￼
	•	Optional: DataBaker / other Mandarin TTS corpora (e.g., ~12 hours single-speaker corpora) if you want more controlled, “textbook” speech. ￼

You probably won’t use all 170+ hours in 5 hours, but you can:
	•	Sample a few thousand short utterances,
	•	Use them to train a tiny classifier (e.g., tone classifier) or just build better embeddings.

⸻

2. Tech stack (centered around Helix)

Frontend
	•	Next.js (App Router) + TypeScript + React
	•	TailwindCSS for styling (fast to iterate UIs)
	•	One simple page:
	•	Select target syllable (dropdown or filter by initial/final).
	•	“Record” button (or upload .wav).
	•	Show score + a tiny history/progress bar per syllable.

Backend

You care most about Helix, and you want to keep ML easy:
	•	Option A (simplest): Node/Next.js-only + external APIs
	•	Use OpenAI Whisper API (or any hosted ASR / embedding API) called from Next.js API routes for:
	•	either: transcribing audio and using correctness as proxy,
	•	or: extracting an embedding from the audio (if using a foundation model that exposes those).
	•	All Helix interaction is done via helix-ts (TypeScript SDK). ￼
	•	Option B (slightly more complex, more control): Python microservice
	•	Python FastAPI service for:
	•	running a pre-trained Mandarin wav2vec2 model from Hugging Face (e.g., Mandarin-Wav2Vec2 or TencentGameMate’s chinese-wav2vec2-large). ￼
	•	exposing a /embed endpoint that takes raw audio, returns a 768-d or 1024-d embedding.
	•	Node/Next.js API routes call that Python service and then talk to Helix via helix-ts.

Given your time and your priority (Helix first), Option A is simpler to ship in 5h. If you really want your own model, Option B is still reasonable if you keep it tiny.

Database: HelixDB
	•	Install and run Helix with the CLI:

curl -sSL https://install.helix-db.com | bash
helix install
helix init
```  [oai_citation:9‡HelixDB Docs](https://docs.helix-db.com/documentation/getting-started/quick-start?utm_source=chatgpt.com)  


	•	Use HelixQL as your schema + query language (strongly typed, compiled to Rust, so your queries are fast). ￼
	•	Use helix-ts SDK on the Node/TS side. ￼

Helix gives you graph + vector in one engine and built-in vector search, which is exactly what you want. ￼

⸻

3. Helix data model (this is where you shine)

You want Helix to model:
	•	Mandarin sound structure (initial/final/tone)
	•	Relationships between syllables
	•	Native reference clips
	•	User attempts
	•	Vectors connecting attempts ↔ references

3.1 Node types

Syllable structure
	•	N::Initial
	•	id (e.g., “zh”)
	•	features (retroflex, affricate, aspirated, etc.)
	•	N::Final
	•	id (e.g., “ang”)
	•	features (vowel height, backness, nasal, rounding)
	•	N::Tone
	•	id ∈ {1,2,3,4,5}
	•	shape (high-level labels: high-level, rising, dipping, falling, neutral)
	•	N::Syllable
	•	pinyin (e.g., “zhang4”)
	•	initial_id
	•	final_id
	•	tone_id
	•	example_hanzi (optional)

Audio + usage
	•	N::ReferenceClip
	•	id
	•	syllable_id
	•	source (“yabla”, “self-recorded”, “aishell”)
	•	speaker_meta (gender, region, if you want)
	•	N::User
	•	id (you or demo user)
	•	N::Attempt
	•	id
	•	user_id
	•	syllable_id (target)
	•	timestamp
	•	segment_score (0–1, for consonant/vowel correctness)
	•	tone_score (0–1)
	•	overall_score

You can add N::ErrorType later if you have time (e.g., “tone 2 vs 3 confusion”, “zh vs z confusion”).

3.2 Edge types

Examples:
	•	E::HasInitial : Syllable -> Initial
	•	E::HasFinal : Syllable -> Final
	•	E::HasTone : Syllable -> Tone
	•	E::NeighborInitial : Initial -> Initial (similar place/manner)
	•	E::NeighborFinal : Final -> Final (similar vowels)
	•	E::ReferenceFor : ReferenceClip -> Syllable
	•	E::AttemptOf : Attempt -> Syllable
	•	E::MadeBy : Attempt -> User

This lets you do things like:
	•	“Find all attempts of syllables with a retroflex initial where the score < 0.6”
	•	“Given this attempt, find neighboring syllables that are acoustically similar (vectors) and phonologically close (graph) to suggest contrast drills.”

3.3 Vector types

Helix has first-class vector support and built-in vector search. ￼

Define e.g.:
	•	V::ReferenceEmbedding
	•	keyed by reference_clip_id
	•	vector dimension = embedding dim (e.g., 768)
	•	V::AttemptEmbedding
	•	keyed by attempt_id

You might also store:
	•	a small V::TextEmbedding for instruction text (“smile more, round lips”) and attach them to Initial/Final nodes so you can retrieve text guidance semantically if you want.

⸻

4. ML / scoring strategy (fast but not fake)

You said: Helix first, accuracy second. So:

4.1 Embedding extraction

Use a pretrained Mandarin speech model:
	•	Mandarin Wav2Vec2 (AISHELL-2 pretrain). ￼
	•	Or chinese-wav2vec2-large pretrained on 10k hours of WenetSpeech, MIT license. ￼

In your Python microservice (if you go that route):
	•	Load the model via transformers (or fairseq if needed).
	•	For each audio clip (reference or user attempt):
	•	Resample to 16kHz if needed.
	•	Run it through the model, take the last hidden state and mean-pool over time → embedding ∈ R^d.

Store:
	•	ReferenceEmbedding(reference_clip_id) for every reference syllable audio (from your pinyin chart / AISHELL subset).
	•	At runtime, compute AttemptEmbedding(attempt_id) and write it to Helix.

4.2 Scoring without heavy training (baseline)

For each attempt:
	1.	Get the embedding e_attempt.
	2.	In Helix, do a vector search against all reference embeddings for that target syllable and maybe all neighbors:
	•	Primary score = cos similarity between e_attempt and the best reference for that syllable.
	•	“Confusion” candidates = top-k references overall, see if they belong to different syllables / tones.
	3.	Turn that similarity into a 0–100 “pronunciation score” with a simple linear rescaling.

This already lets you:
	•	Show “how close you are to a native reference”
	•	Detect if user sounded more like a different syllable (e.g., zi instead of zhi) by looking at which syllable’s reference you are closest to.

4.3 Quick trainable component (if time)

If you really want to say you “trained a model”:
	•	Use a subset of AISHELL-1 (e.g., 5–10k syllable-level clips). ￼
	•	Extract embeddings with the same wav2vec2 model.
	•	Train a small classifier:
	•	easiest: tone classifier (labels 1–4) based on syllable-level average pitch or embedding.
	•	or: classifier over broad syllable groups (e.g., “zh/ch/sh/ri vs j/q/x vs z/c/s”).

During inference:
	•	Use classifier probability for correct tone as tone_score.
	•	Use embedding similarity for consonant/vowel segment_score.

Combine into overall_score = 0.5 * segment + 0.5 * tone.

Even if the classifier isn’t perfect, it’s a legit ML component.

⸻

5. How Helix is used at runtime (core flows)

5.1 Precompute / ingest phase

Offline script (Python or Node):
	1.	Parse pinyin chart (e.g., PurpleCulture / Yabla) and create:
	•	Initial, Final, Tone, Syllable nodes + HasInitial/Final/Tone edges.
	2.	For each syllable with reference audio:
	•	Compute embedding.
	•	Insert ReferenceClip node + ReferenceEmbedding.
	3.	Add NeighborInitial / NeighborFinal edges based on feature similarity.

5.2 User practice flow

When user selects syllable “zhang4” and records:
	1.	Frontend sends audio → backend.
	2.	Backend:
	•	Calls embedding service → gets e_attempt.
	•	Creates Attempt node + AttemptEmbedding.
	3.	Issues a HelixQL hybrid query something like:
	•	Find the Syllable node for “zhang4”.
	•	From there, traverse to all its ReferenceClips.
	•	Do vector similarity search against those reference embeddings (and maybe references of neighbor syllables).
	•	Compute scores & pick confusion candidates.

The important bit for the judges: one Helix query does both the similarity search and the graph traversal, instead of you juggling a separate vector DB + graph DB. That’s what Helix is built for. ￼

5.3 Progress / curriculum view

To render a simple progress UI:
	•	Query from User -> Attempt -> Syllable -> Initial/Final/Tone.
	•	Aggregate average score per Syllable, or per Initial, or per Tone.
	•	Use that to color bars / chips in your React UI:
	•	e.g., retroflex initials row shows weaker scores → highlight as “practice more”.

This is super Helix-y: local graph traversal + aggregation, no clunky joins.

⸻

6. A realistic 5-hour plan

Obviously approximate, but to keep you grounded:

Hour 0–1: Helix + data model
	•	Install Helix CLI, run local instance. ￼
	•	Define minimal .hx schema with Initial, Final, Tone, Syllable, ReferenceClip, Attempt, User, and vector types.
	•	Use helix quickstart for TypeScript to test a query from Node. ￼

Hour 1–2: Syllable graph + reference ingest
	•	Hardcode or parse pinyin syllable list (from a CSV/JSON you prepare quickly based on PurpleCulture/Yabla). ￼
	•	Insert Initial/Final/Tone/Syllable nodes and edges via a small Node or Python script.
	•	For a subset (say 50–100 syllables), associate reference audio and compute embeddings (Python script).

Hour 2–3: Backend API
	•	Implement /api/attempt:
	•	Accept audio + target syllable id.
	•	Get embedding (via Python service or external API).
	•	Insert Attempt + AttemptEmbedding.
	•	Call a Helix query to compute:
	•	similarity to reference(s),
	•	a numeric score,
	•	maybe top 3 “confused with” syllables.
	•	Implement /api/progress:
	•	Query Helix for average scores per syllable / initial.

Hour 3–4: Frontend (React + Tailwind)
	•	Simple page:
	•	Syllable selector (list grouped by initial/final).
	•	Record/upload widget.
	•	After submit: display:
	•	big numeric score,
	•	simple bar chart of recent attempts of that syllable,
	•	a small grid heatmap of syllables (like a pinyin chart) colored by performance.

Hour 4–5: Polish + Helix story
	•	If time, add a tiny tone classifier or more refined scores.
	•	Polish queries (maybe one cool “find my weakest initial” query).
	•	Prepare your 2-minute pitch framing:
	•	“Mandarin pronunciation coach with a graph of all syllables + native reference clips stored in HelixDB.”
	•	“We use Helix’s graph + vector engine to:
– model all Mandarin sounds (initial/final/tone graph),
– store native embeddings,
– and evaluate each attempt via similarity and graph analytics in one place.”
