import { HelixDB } from "helix-ts";

async function main() {
  try {
    // Create a client pointing at the local Helix instance
    const client = new HelixDB("http://localhost:6969");

    console.log("Testing HelixDB connection...\n");

    // Test 1: Add a user
    console.log("Creating test user...");
    const userResult = await client.query("AddUser", { name: "TestUser" });
    console.log("User created:", userResult);
    console.log();

    // Test 2: Add a tone (prerequisite for syllables)
    console.log("Creating tone (4th tone - falling)...");
    const toneResult = await client.query("AddTone", {
      id: 4,
      label: "falling"
    });
    console.log("Tone created:", toneResult);
    console.log();

    // Test 3: Add an initial consonant
    console.log("Creating initial 'zh' (retroflex)...");
    const initialResult = await client.query("AddInitial", {
      id: "zh",
      ipa: "ʈʂ",
      place: "retroflex",
      manner: "affricate",
      aspirated: false,
      retroflex: true
    });
    console.log("Initial created:", initialResult);
    console.log();

    // Test 4: Add a final
    console.log("Creating final 'ang'...");
    const finalResult = await client.query("AddFinal", {
      id: "ang",
      ipa: "ɑŋ",
      vowel_height: "low",
      vowel_backness: "back",
      rounded: false,
      nasal: true
    });
    console.log("Final created:", finalResult);
    console.log();

    // Test 5: Add a complete syllable
    console.log("Creating syllable 'zhang4' (张)...");
    const syllableResult = await client.query("AddSyllable", {
      id: "zhang4",
      pinyin: "zhang",
      tone_number: 4,
      example_hanzi: "张",
      description: "surname Zhang; to open/spread",
      initial_id: "zh",
      final_id: "ang",
      tone_id: 4
    });
    console.log("Syllable created:", syllableResult);
    console.log();

    console.log("All tests completed successfully!");
  } catch (error) {
    console.error("Error during HelixDB test:");
    console.error(error);
    process.exit(1);
  }
}

main();
