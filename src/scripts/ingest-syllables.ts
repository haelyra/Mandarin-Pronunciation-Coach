/**
 * Populate HelixDB with Initial, Final, Tone, and Syllable nodes.
 * This must be run BEFORE ingesting reference audio.
 */

import { HelixDB } from "helix-ts";
import * as fs from "fs";
import * as path from "path";

// Read syllables.json
const syllablesJsonPath = path.join(process.cwd(), "syllables.json");
const syllablesData = JSON.parse(fs.readFileSync(syllablesJsonPath, "utf-8"));

interface SyllablesData {
  syllablesByInitial: Record<string, string[]>;
}

const HELIX_URL = "http://localhost:6969";

// Tone labels
const TONE_LABELS: Record<number, string> = {
  1: "high",
  2: "rising",
  3: "dipping",
  4: "falling",
  5: "neutral",
};

// Initial consonant data (simplified - you may want to expand this)
const INITIALS: Record<string, { ipa: string; place: string; manner: string; aspirated: boolean; retroflex: boolean }> = {
  "": { ipa: "", place: "none", manner: "none", aspirated: false, retroflex: false },
  "b": { ipa: "p", place: "bilabial", manner: "stop", aspirated: false, retroflex: false },
  "p": { ipa: "pʰ", place: "bilabial", manner: "stop", aspirated: true, retroflex: false },
  "m": { ipa: "m", place: "bilabial", manner: "nasal", aspirated: false, retroflex: false },
  "f": { ipa: "f", place: "labiodental", manner: "fricative", aspirated: false, retroflex: false },
  "d": { ipa: "t", place: "alveolar", manner: "stop", aspirated: false, retroflex: false },
  "t": { ipa: "tʰ", place: "alveolar", manner: "stop", aspirated: true, retroflex: false },
  "n": { ipa: "n", place: "alveolar", manner: "nasal", aspirated: false, retroflex: false },
  "l": { ipa: "l", place: "alveolar", manner: "lateral", aspirated: false, retroflex: false },
  "z": { ipa: "ts", place: "alveolar", manner: "affricate", aspirated: false, retroflex: false },
  "c": { ipa: "tsʰ", place: "alveolar", manner: "affricate", aspirated: true, retroflex: false },
  "s": { ipa: "s", place: "alveolar", manner: "fricative", aspirated: false, retroflex: false },
  "zh": { ipa: "ʈʂ", place: "retroflex", manner: "affricate", aspirated: false, retroflex: true },
  "ch": { ipa: "ʈʂʰ", place: "retroflex", manner: "affricate", aspirated: true, retroflex: true },
  "sh": { ipa: "ʂ", place: "retroflex", manner: "fricative", aspirated: false, retroflex: true },
  "r": { ipa: "ʐ", place: "retroflex", manner: "fricative", aspirated: false, retroflex: true },
  "g": { ipa: "k", place: "velar", manner: "stop", aspirated: false, retroflex: false },
  "k": { ipa: "kʰ", place: "velar", manner: "stop", aspirated: true, retroflex: false },
  "h": { ipa: "x", place: "velar", manner: "fricative", aspirated: false, retroflex: false },
  "j": { ipa: "tɕ", place: "alveolo-palatal", manner: "affricate", aspirated: false, retroflex: false },
  "q": { ipa: "tɕʰ", place: "alveolo-palatal", manner: "affricate", aspirated: true, retroflex: false },
  "x": { ipa: "ɕ", place: "alveolo-palatal", manner: "fricative", aspirated: false, retroflex: false },
  "w": { ipa: "w", place: "labial-velar", manner: "approximant", aspirated: false, retroflex: false },
  "y": { ipa: "j", place: "palatal", manner: "approximant", aspirated: false, retroflex: false },
};

// Final vowel data (simplified - you may want to expand this)
const FINALS: Record<string, { ipa: string; vowel_height: string; vowel_backness: string; rounded: boolean; nasal: boolean }> = {
  "a": { ipa: "a", vowel_height: "low", vowel_backness: "central", rounded: false, nasal: false },
  "ai": { ipa: "ai", vowel_height: "low", vowel_backness: "front", rounded: false, nasal: false },
  "ao": { ipa: "au", vowel_height: "low", vowel_backness: "back", rounded: false, nasal: false },
  "an": { ipa: "an", vowel_height: "low", vowel_backness: "front", rounded: false, nasal: true },
  "ang": { ipa: "ɑŋ", vowel_height: "low", vowel_backness: "back", rounded: false, nasal: true },
  "o": { ipa: "o", vowel_height: "mid", vowel_backness: "back", rounded: true, nasal: false },
  "ou": { ipa: "ou", vowel_height: "mid", vowel_backness: "back", rounded: true, nasal: false },
  "e": { ipa: "ɤ", vowel_height: "mid", vowel_backness: "back", rounded: false, nasal: false },
  "ei": { ipa: "ei", vowel_height: "mid", vowel_backness: "front", rounded: false, nasal: false },
  "en": { ipa: "ən", vowel_height: "mid", vowel_backness: "central", rounded: false, nasal: true },
  "eng": { ipa: "əŋ", vowel_height: "mid", vowel_backness: "central", rounded: false, nasal: true },
  "er": { ipa: "ɚ", vowel_height: "mid", vowel_backness: "central", rounded: false, nasal: false },
  "i": { ipa: "i", vowel_height: "high", vowel_backness: "front", rounded: false, nasal: false },
  "ia": { ipa: "ia", vowel_height: "high", vowel_backness: "front", rounded: false, nasal: false },
  "iao": { ipa: "iau", vowel_height: "high", vowel_backness: "front", rounded: false, nasal: false },
  "ie": { ipa: "ie", vowel_height: "high", vowel_backness: "front", rounded: false, nasal: false },
  "iu": { ipa: "iou", vowel_height: "high", vowel_backness: "front", rounded: false, nasal: false },
  "ian": { ipa: "iɛn", vowel_height: "high", vowel_backness: "front", rounded: false, nasal: true },
  "iang": { ipa: "iɑŋ", vowel_height: "high", vowel_backness: "front", rounded: false, nasal: true },
  "in": { ipa: "in", vowel_height: "high", vowel_backness: "front", rounded: false, nasal: true },
  "ing": { ipa: "iŋ", vowel_height: "high", vowel_backness: "front", rounded: false, nasal: true },
  "iong": { ipa: "iʊŋ", vowel_height: "high", vowel_backness: "front", rounded: false, nasal: true },
  "u": { ipa: "u", vowel_height: "high", vowel_backness: "back", rounded: true, nasal: false },
  "ua": { ipa: "ua", vowel_height: "high", vowel_backness: "back", rounded: true, nasal: false },
  "uo": { ipa: "uo", vowel_height: "high", vowel_backness: "back", rounded: true, nasal: false },
  "uai": { ipa: "uai", vowel_height: "high", vowel_backness: "back", rounded: true, nasal: false },
  "ui": { ipa: "uei", vowel_height: "high", vowel_backness: "back", rounded: true, nasal: false },
  "uan": { ipa: "uan", vowel_height: "high", vowel_backness: "back", rounded: true, nasal: true },
  "uang": { ipa: "uɑŋ", vowel_height: "high", vowel_backness: "back", rounded: true, nasal: true },
  "un": { ipa: "uən", vowel_height: "high", vowel_backness: "back", rounded: true, nasal: true },
  "ong": { ipa: "ʊŋ", vowel_height: "high", vowel_backness: "back", rounded: true, nasal: true },
  "ü": { ipa: "y", vowel_height: "high", vowel_backness: "front", rounded: true, nasal: false },
  "üe": { ipa: "ye", vowel_height: "high", vowel_backness: "front", rounded: true, nasal: false },
  "üan": { ipa: "yɛn", vowel_height: "high", vowel_backness: "front", rounded: true, nasal: true },
  "ün": { ipa: "yn", vowel_height: "high", vowel_backness: "front", rounded: true, nasal: true },
  // Add more finals as needed...
};

async function main() {
  console.log("=".repeat(60));
  console.log("Syllable Population Script");
  console.log("=".repeat(60));
  console.log();

  const client = new HelixDB(HELIX_URL);
  console.log(`✓ Connected to Helix at ${HELIX_URL}`);
  console.log();

  let created = 0;
  let skipped = 0;
  let errors = 0;

  // 1. Add tones
  console.log("Adding tones...");
  for (let i = 1; i <= 5; i++) {
    try {
      await client.query("AddTone", {
        id: i,
        label: TONE_LABELS[i],
      });
      created++;
    } catch (error: any) {
      if (error.message?.includes("already exists") || error.message?.includes("duplicate")) {
        skipped++;
      } else {
        console.error(`  ✗ Failed to add tone ${i}: ${error.message}`);
        errors++;
      }
    }
  }
  console.log(`  ✓ Tones: ${created} created, ${skipped} skipped, ${errors} errors\n`);

  // 2. Add initials
  console.log("Adding initials...");
  created = 0;
  skipped = 0;
  errors = 0;
  for (const [id, data] of Object.entries(INITIALS)) {
    try {
      await client.query("AddInitial", {
        id,
        ...data,
      });
      created++;
    } catch (error: any) {
      if (error.message?.includes("already exists") || error.message?.includes("duplicate")) {
        skipped++;
      } else {
        console.error(`  ✗ Failed to add initial ${id}: ${error.message}`);
        errors++;
      }
    }
  }
  console.log(`  ✓ Initials: ${created} created, ${skipped} skipped, ${errors} errors\n`);

  // 3. Add finals (simplified - only add common ones)
  console.log("Adding finals...");
  created = 0;
  skipped = 0;
  errors = 0;
  const seenFinals = new Set<string>();
  
  // Extract all unique finals from syllables.json
  const syllablesByInitial = (syllablesData as SyllablesData).syllablesByInitial;
  for (const syllables of Object.values(syllablesByInitial)) {
    const syllablesArray = syllables as string[];
    for (const syllable of syllablesArray) {
      // Extract final (everything after initial)
      let final = syllable;
      for (const initial of Object.keys(INITIALS)) {
        if (initial && syllable.startsWith(initial)) {
          final = syllable.slice(initial.length);
          break;
        }
      }
      if (final && !seenFinals.has(final)) {
        seenFinals.add(final);
        const finalData = FINALS[final] || {
          ipa: final,
          vowel_height: "unknown",
          vowel_backness: "unknown",
          rounded: false,
          nasal: final.includes("n") || final.includes("ng"),
        };
        try {
          await client.query("AddFinal", {
            id: final,
            ...finalData,
          });
          created++;
        } catch (error: any) {
          if (error.message?.includes("already exists") || error.message?.includes("duplicate")) {
            skipped++;
          } else {
            console.error(`  ✗ Failed to add final ${final}: ${error.message}`);
            errors++;
          }
        }
      }
    }
  }
  console.log(`  ✓ Finals: ${created} created, ${skipped} skipped, ${errors} errors\n`);

  // 4. Add syllables from syllables.json
  console.log("Adding syllables...");
  created = 0;
  skipped = 0;
  errors = 0;
  
  for (const [initial, syllables] of Object.entries(syllablesByInitial)) {
    for (const syllableBase of syllables) {
      // Add all 5 tones for each syllable
      for (let tone = 1; tone <= 5; tone++) {
        const syllableId = `${syllableBase}${tone}`;
        
        // Extract final
        let final = syllableBase;
        for (const init of Object.keys(INITIALS)) {
          if (init && syllableBase.startsWith(init)) {
            final = syllableBase.slice(init.length);
            break;
          }
        }
        
        try {
          await client.query("AddSyllable", {
            id: syllableId,
            pinyin: syllableBase,
            tone_number: tone,
            example_hanzi: "", // You can add this later
            description: "",
            initial_id: initial || "",
            final_id: final,
            tone_id: tone,
          });
          created++;
        } catch (error: any) {
          if (error.message?.includes("already exists") || error.message?.includes("duplicate")) {
            skipped++;
          } else {
            console.error(`  ✗ Failed to add syllable ${syllableId}: ${error.message}`);
            errors++;
          }
        }
      }
    }
  }
  console.log(`  ✓ Syllables: ${created} created, ${skipped} skipped, ${errors} errors\n`);

  console.log("=".repeat(60));
  console.log("Population complete!");
  console.log("=".repeat(60));
  console.log("\nYou can now run: npm run ingest:refs");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});

