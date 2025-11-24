import fs from "node:fs/promises";
import path from "node:path";
import { HelixDB } from "helix-ts";
import { getAudioEmbedding } from "../lib/embedClient";

const HELIX_URL = "http://localhost:6969";
const REFERENCES_DIR = path.join(process.cwd(), "audio_loader", "reference");

async function main() {
  console.log("=".repeat(60));
  console.log("Reference Audio Ingestion Script");
  console.log("=".repeat(60));
  console.log();

  // Create Helix client
  const client = new HelixDB(HELIX_URL);
  console.log(`✓ Connected to Helix at ${HELIX_URL}`);
  console.log(`✓ Reading reference audio from: ${REFERENCES_DIR}`);
  console.log();

  // Read all files from references directory
  let files: string[];
  try {
    files = await fs.readdir(REFERENCES_DIR);
  } catch (error) {
    console.error(`✗ Failed to read directory: ${REFERENCES_DIR}`);
    console.error(`  Error: ${error instanceof Error ? error.message : error}`);
    console.error(`  Make sure the directory exists and contains audio files.`);
    process.exit(1);
  }

  // Filter for audio files (.wav, .webm, .mp3)
  const audioFiles = files.filter((file) => {
    const ext = path.extname(file).toLowerCase();
    return ext === ".wav" || ext === ".webm" || ext === ".mp3";
  });

  if (audioFiles.length === 0) {
    console.warn(`⚠ No audio files found in ${REFERENCES_DIR}`);
    console.warn(`  Looking for files with extensions: .wav, .webm, .mp3`);
    console.log();
    console.log("Ingestion complete (no files to process).");
    return;
  }

  console.log(`Found ${audioFiles.length} audio file(s) to ingest:`);
  audioFiles.forEach((file) => console.log(`  - ${file}`));
  console.log();

  // Process each audio file
  let successCount = 0;
  let errorCount = 0;

  for (const file of audioFiles) {
    try {
      console.log(`Processing: ${file}`);

      // Parse syllableId (filename without extension)
      // E.g., "ba1.mp3" -> "ba1", "zhang4.mp3" -> "zhang4"
      const syllableId = path.basename(file, path.extname(file));

      if (!syllableId) {
        console.error(`  ✗ Could not extract syllableId from filename: ${file}`);
        errorCount++;
        continue;
      }

      console.log(`  Syllable ID: ${syllableId}`);

      // Read audio file as buffer
      const audioPath = path.join(REFERENCES_DIR, file);
      const buffer = await fs.readFile(audioPath);
      console.log(`  Read ${buffer.length} bytes`);

      // Get embedding from Python service
      console.log(`  Generating embedding...`);
      const embedding = await getAudioEmbedding(buffer);
      console.log(`  Generated embedding (dimension: ${embedding.length})`);

      // Create unique clip ID
      const clipId = `ref_${syllableId}_${file}`;

      // Insert into Helix
      console.log(`  Inserting into Helix as: ${clipId}`);
      await client.query("AddReferenceWithEmbedding", {
        clip_id: clipId,
        syllable_id: syllableId,
        source: "local",
        speaker_id: "default",
        audio_path: audioPath,
        embedding: embedding,
      });

      console.log(`  ✓ Successfully ingested ${file}`);
      console.log();
      successCount++;
    } catch (error) {
      console.error(`  ✗ Failed to ingest ${file}`);
      console.error(
        `    Error: ${error instanceof Error ? error.message : error}`
      );
      if (error instanceof Error && error.stack) {
        console.error(`    Stack: ${error.stack}`);
      }
      console.log();
      errorCount++;
    }
  }

  // Summary
  console.log("=".repeat(60));
  console.log("Ingestion Summary");
  console.log("=".repeat(60));
  console.log(`Total files processed: ${audioFiles.length}`);
  console.log(`✓ Successfully ingested: ${successCount}`);
  console.log(`✗ Failed: ${errorCount}`);
  console.log();

  if (errorCount > 0) {
    console.warn(
      "⚠ Some files failed to ingest. Check the errors above for details."
    );
    process.exit(1);
  } else {
    console.log("✓ All reference audio files ingested successfully!");
  }
}

main().catch((err) => {
  console.error("Fatal error in ingestion script:", err);
  process.exit(1);
});
