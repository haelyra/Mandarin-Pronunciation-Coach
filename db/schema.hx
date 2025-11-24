// ============================================================================
// NODE TYPES
// ============================================================================

N::User {
  INDEX identifier: String,
  name: String,
  created_at: Date DEFAULT NOW
}

N::Initial {
  INDEX identifier: String,
  ipa: String,
  place: String,
  manner: String,
  aspirated: Boolean,
  retroflex: Boolean
}

N::Final {
  INDEX identifier: String,
  ipa: String,
  vowel_height: String,
  vowel_backness: String,
  rounded: Boolean,
  nasal: Boolean
}

N::Tone {
  INDEX identifier: U8,
  tone_label: String
}

N::Syllable {
  INDEX identifier: String,
  pinyin: String,
  tone_number: U8,
  example_hanzi: String,
  description: String
}

N::ReferenceClip {
  INDEX identifier: String,
  syllable_id: String,
  source: String,
  speaker_id: String,
  audio_path: String
}

N::Attempt {
  INDEX identifier: String,
  user_id: String,
  syllable_id: String,
  created_at: Date DEFAULT NOW,
  segment_score: F64,
  tone_score: F64,
  overall_score: F64
}

// ============================================================================
// EDGE TYPES
// ============================================================================

E::Syllable_to_Initial {
  From: Syllable,
  To: Initial,
  Properties: {}
}

E::Syllable_to_Final {
  From: Syllable,
  To: Final,
  Properties: {}
}

E::Syllable_to_Tone {
  From: Syllable,
  To: Tone,
  Properties: {}
}

E::Reference_to_Syllable {
  From: ReferenceClip,
  To: Syllable,
  Properties: {}
}

E::Attempt_of_Syllable {
  From: Attempt,
  To: Syllable,
  Properties: {}
}

E::Attempt_of_User {
  From: Attempt,
  To: User,
  Properties: {}
}

// ============================================================================
// VECTOR TYPES
// ============================================================================

V::ReferenceEmbedding {
  embedding: [F64]
}

E::Reference_to_Embedding {
  From: ReferenceClip,
  To: ReferenceEmbedding,
  Properties: {}
}

V::AttemptEmbedding {
  embedding: [F64]
}

E::Attempt_to_Embedding {
  From: Attempt,
  To: AttemptEmbedding,
  Properties: {}
}
