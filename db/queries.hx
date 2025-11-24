// ============================================================================
// USER QUERIES
// ============================================================================
QUERY AddUser(name: String) =>
    user <- AddN<User>({ identifier: name, name: name })
    RETURN user
// ============================================================================
// SYLLABLE QUERIES
// ============================================================================
QUERY AddSyllable(
    id: String,
    pinyin: String,
    tone_number: U8,
    example_hanzi: String,
    description: String,
    initial_id: String,
    final_id: String,
    tone_id: U8
) =>
    syllable <- AddN<Syllable>({
        identifier: id,
        pinyin: pinyin,
        tone_number: tone_number,
        example_hanzi: example_hanzi,
        description: description
    })
    initial <- N<Initial>({identifier: initial_id})
    final_node <- N<Final>({identifier: final_id})
    tone <- N<Tone>({identifier: tone_id})
    AddE<Syllable_to_Initial>::From(syllable)::To(initial)
    AddE<Syllable_to_Final>::From(syllable)::To(final_node)
    AddE<Syllable_to_Tone>::From(syllable)::To(tone)
    RETURN syllable
// ============================================================================
// INITIAL (CONSONANT) QUERIES
// ============================================================================
QUERY AddInitial(
    id: String,
    ipa: String,
    place: String,
    manner: String,
    aspirated: Boolean,
    retroflex: Boolean
) =>
    initial <- AddN<Initial>({
        identifier: id,
        ipa: ipa,
        place: place,
        manner: manner,
        aspirated: aspirated,
        retroflex: retroflex
    })
    RETURN initial
// ============================================================================
// FINAL (VOWEL) QUERIES
// ============================================================================
QUERY AddFinal(
    id: String,
    ipa: String,
    vowel_height: String,
    vowel_backness: String,
    rounded: Boolean,
    nasal: Boolean
) =>
    final_node <- AddN<Final>({
        identifier: id,
        ipa: ipa,
        vowel_height: vowel_height,
        vowel_backness: vowel_backness,
        rounded: rounded,
        nasal: nasal
    })
    RETURN final_node
// ============================================================================
// TONE QUERIES
// ============================================================================
QUERY AddTone(id: U8, label: String) =>
    tone <- AddN<Tone>({ identifier: id, tone_label: label })
    RETURN tone
// ============================================================================
// ATTEMPT QUERIES
// ============================================================================
QUERY AddAttempt(
    id: String,
    user_id: String,
    syllable_id: String,
    segment_score: F64,
    tone_score: F64,
    overall_score: F64
) =>
    attempt <- AddN<Attempt>({
        identifier: id,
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
    RETURN attempt
// ============================================================================
// REFERENCE CLIP QUERIES
// ============================================================================
QUERY AddReferenceClip(
    id: String,
    syllable_id: String,
    source: String,
    speaker_id: String,
    audio_path: String
) =>
    clip <- AddN<ReferenceClip>({
        identifier: id,
        syllable_id: syllable_id,
        source: source,
        speaker_id: speaker_id,
        audio_path: audio_path
    })
    syllable <- N<Syllable>({identifier: syllable_id})
    AddE<Reference_to_Syllable>::From(clip)::To(syllable)
    RETURN clip
// ============================================================================
// RETRIEVAL QUERIES
// ============================================================================
QUERY GetUserAttempts(user_id: String) =>
    attempts <- N<User>({identifier: user_id})::In<Attempt_of_User>
    RETURN attempts
QUERY GetSyllableAttempts(syllable_id: String) =>
    attempts <- N<Syllable>({identifier: syllable_id})::In<Attempt_of_Syllable>
    RETURN attempts

// ============================================================================
// ATTEMPT WITH EMBEDDING QUERIES
// ============================================================================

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

// ============================================================================
// REFERENCE EMBEDDING QUERIES
// ============================================================================

QUERY GetReferenceEmbeddingsForSyllable(syllable_id: String) =>
    syllable <- N<Syllable>({identifier: syllable_id})
    clips <- syllable::In<Reference_to_Syllable>
    embeddings <- clips::Out<Reference_to_Embedding>
    RETURN embeddings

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

// ============================================================================
// VECTOR SEARCH QUERIES
// ============================================================================

QUERY SearchSimilarReferences(query_embedding: [F64], limit: U32) =>
    results <- SearchV<ReferenceEmbedding>(query_embedding, limit)
    RETURN results
