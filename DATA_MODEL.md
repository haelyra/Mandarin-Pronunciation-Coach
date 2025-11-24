Helix data model (this is where you shine)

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

