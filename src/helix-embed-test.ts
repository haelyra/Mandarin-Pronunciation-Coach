/**
 * Test script for integrating audio embeddings with HelixDB.
 *
 * This script:
 * 1. Reads a test audio file
 * 2. Gets an embedding from the Python embedding service
 * 3. Inserts an Attempt node with its embedding into HelixDB
 *
 * Prerequisites:
 * - HelixDB running at http://localhost:6969
 * - Python embedding service running at http://localhost:8000
 * - Test audio file at ./samples/test_zhang4.wav
 *
 * Example HelixQL query that should be added to db/queries.hx:
 *
 * QUERY AddAttemptWithEmbedding(
 *     attempt_id: String,
 *     user_id: String,
 *     syllable_id: String,
 *     embedding: [F64],
 *     segment_score: F64,
 *     tone_score: F64,
 *     overall_score: F64
 * ) =>
 *     attempt <- AddN<Attempt>({
 *         identifier: attempt_id,
 *         user_id: user_id,
 *         syllable_id: syllable_id,
 *         segment_score: segment_score,
 *         tone_score: tone_score,
 *         overall_score: overall_score
 *     })
 *     user <- N<User>({identifier: user_id})
 *     syllable <- N<Syllable>({identifier: syllable_id})
 *     AddE<Attempt_of_User>::From(attempt)::To(user)
 *     AddE<Attempt_of_Syllable>::From(attempt)::To(syllable)
 *
 *     embedding_vec <- AddV<AttemptEmbedding>({ embedding: embedding })
 *     AddE<Attempt_to_Embedding>::From(attempt)::To(embedding_vec)
 *
 *     RETURN attempt
 */

import { HelixDB } from "helix-ts";
import { getAudioEmbedding, checkEmbedServiceHealth } from "./lib/embedClient";
import { promises as fs } from "fs";
import path from "path";

const HELIX_URL = "http://localhost:6969";
const TEST_AUDIO_PATH = "./samples/test_zhang4.wav";

async function main() {
  console.log("=".repeat(60));
  console.log("Testing Audio Embedding + HelixDB Integration");
  console.log("=".repeat(60));
  console.log();

  try {
    // Step 1: Check embedding service health
    console.log("1. Checking embedding service health...");
    const isHealthy = await checkEmbedServiceHealth();
    if (!isHealthy) {
      throw new Error(
        "Embedding service is not healthy. Make sure it's running at http://localhost:8000"
      );
    }
    console.log("✅ Embedding service is healthy");
    console.log();

    // Step 2: Check if test audio file exists
    console.log("2. Checking for test audio file...");
    const audioPath = path.resolve(TEST_AUDIO_PATH);
    try {
      await fs.access(audioPath);
      console.log(`✅ Found test audio: ${audioPath}`);
    } catch {
      console.log(`⚠️  Test audio file not found at: ${audioPath}`);
      console.log("   Creating a placeholder note...");
      console.log(
        "   NOTE: You'll need a real WAV file for actual embedding generation."
      );
      console.log();
    }
    console.log();

    // Step 3: Read audio file
    console.log("3. Reading audio file...");
    let audioBuffer: Buffer;
    try {
      audioBuffer = await fs.readFile(audioPath);
      console.log(`✅ Read ${audioBuffer.length} bytes`);
    } catch {
      console.log("⚠️  Skipping embedding generation (no audio file)");
      console.log(
        "   To run full test, place a WAV file at: ./samples/test_zhang4.wav"
      );
      console.log();
      console.log("Test completed with warnings.");
      return;
    }
    console.log();

    // Step 4: Get embedding from Python service
    console.log("4. Generating audio embedding...");
    const embedding = await getAudioEmbedding(audioBuffer);
    console.log(`✅ Generated embedding with dimension: ${embedding.length}`);
    console.log(
      `   First 5 values: [${embedding.slice(0, 5).map((v) => v.toFixed(4)).join(", ")}...]`
    );
    console.log();

    // Step 5: Connect to HelixDB
    console.log("5. Connecting to HelixDB...");
    const client = new HelixDB(HELIX_URL);
    console.log(`✅ Connected to Helix at ${HELIX_URL}`);
    console.log();

    // Step 6: Ensure prerequisite data exists
    console.log("6. Setting up prerequisite data...");

    // Create test user if not exists
    try {
      await client.query("AddUser", { name: "test_user" });
      console.log("✅ Created test user");
    } catch (err) {
      console.log("   (User may already exist - continuing...)");
    }

    // Ensure syllable exists (you may need to create initial/final/tone first)
    console.log("   Attempting to use syllable 'zhang4' (create if needed)");
    console.log();

    // Step 7: Insert attempt with embedding
    console.log("7. Inserting Attempt with embedding into Helix...");

    const attemptId = `attempt_test_${Date.now()}`;
    const attemptData = {
      attempt_id: attemptId,
      user_id: "test_user",
      syllable_id: "zhang4",
      embedding: embedding,
      segment_score: 0.85, // Mock score
      tone_score: 0.78, // Mock score
      overall_score: 0.815, // Mock average
    };

    try {
      const result = await client.query("AddAttemptWithEmbedding", attemptData);
      console.log("✅ Successfully inserted attempt with embedding!");
      console.log(`   Attempt ID: ${attemptId}`);
      console.log(`   Result:`, result);
    } catch (err) {
      console.log("❌ Failed to insert attempt:");
      console.log(
        "   This query may not exist yet. Add 'AddAttemptWithEmbedding' to db/queries.hx"
      );
      console.log("   See the comment at the top of this file for the query definition.");
      throw err;
    }

    console.log();
    console.log("=".repeat(60));
    console.log("✅ All tests completed successfully!");
    console.log("=".repeat(60));
  } catch (error) {
    console.error();
    console.error("=".repeat(60));
    console.error("❌ Test failed:");
    console.error("=".repeat(60));
    console.error(error);
    console.error();
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("Unhandled error:", error);
  process.exit(1);
});
