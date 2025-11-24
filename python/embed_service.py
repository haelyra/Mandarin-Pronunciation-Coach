"""
FastAPI service for generating audio embeddings using pretrained Chinese Wav2Vec2 model.

Run with:
    uvicorn embed_service:app --host 0.0.0.0 --port 8000 --reload

Or:
    python -m uvicorn embed_service:app --host 0.0.0.0 --port 8000 --reload
"""

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from transformers import Wav2Vec2Processor, Wav2Vec2Model
import torch
import soundfile as sf
import numpy as np
import io
import tempfile
import os
from typing import List

# Try to import pydub for WebM/MP3 support
try:
    from pydub import AudioSegment
    PYDUB_AVAILABLE = True
except ImportError:
    PYDUB_AVAILABLE = False
    print("⚠️  pydub not available - WebM/MP3 files may not be supported")

# Model configuration
MODEL_NAME = "wbbbbb/wav2vec2-large-chinese-zh-cn"

# Initialize FastAPI app
app = FastAPI(title="Audio Embedding Service")

# Add CORS middleware to allow requests from Node.js backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global variables for model and processor
processor = None
model = None

@app.on_event("startup")
async def startup_event():
    """Load the Wav2Vec2 model and processor on startup."""
    global processor, model

    print(f"Loading Chinese Wav2Vec2 model: {MODEL_NAME}")
    print("This may take a few minutes on first run...")

    try:
        processor = Wav2Vec2Processor.from_pretrained(MODEL_NAME)
        model = Wav2Vec2Model.from_pretrained(MODEL_NAME)

        # Set model to evaluation mode (no training)
        model.eval()

        # Keep on CPU (no GPU assumptions)
        model = model.to("cpu")

        print("✅ Model loaded successfully!")
    except Exception as e:
        print(f"❌ Error loading model: {e}")
        raise

@app.get("/health")
async def health_check():
    """Health check endpoint."""
    if model is None or processor is None:
        return {"status": "error", "message": "Model not loaded"}
    return {"status": "ok", "model": MODEL_NAME}

@app.post("/embed")
async def create_embedding(file: UploadFile = File(...)):
    """
    Generate audio embedding from uploaded audio file.

    Supports:
    - WAV, FLAC, OGG (via soundfile)
    - WebM, MP3, M4A, AAC (via pydub, requires ffmpeg)

    Args:
        file: Audio file in any supported format

    Returns:
        JSON with embedding array: {"embedding": [float, float, ...]}
    """
    if model is None or processor is None:
        raise HTTPException(status_code=503, detail="Model not ready")

    try:
        # Read uploaded file bytes
        audio_bytes = await file.read()

        # Validate file is not empty
        if len(audio_bytes) == 0:
            raise HTTPException(status_code=400, detail="Audio file is empty")

        # Get file extension/content type to determine format
        file_extension = file.filename.split('.')[-1].lower() if file.filename else ''
        content_type = file.content_type or ''

        print(f"📥 Received file: {file.filename}, type: {content_type}, extension: {file_extension}")
        print(f"📊 File size: {len(audio_bytes)} bytes")
        print(f"🔍 pydub available: {PYDUB_AVAILABLE}")
        
        # Check first few bytes to verify it's a valid audio file
        if len(audio_bytes) > 4:
            header = audio_bytes[:4]
            print(f"🔍 File header (hex): {header.hex()}")

        # Try pydub FIRST for browser recordings (which are often WebM)
        # Fallback to soundfile only if pydub fails or is not available

        if PYDUB_AVAILABLE:
            # Try pydub first (works with WebM, MP3, etc.)
            print(f"🔄 Attempting to load audio with pydub...")
            try:
                # Create a fresh BytesIO for each attempt
                audio_io = io.BytesIO(audio_bytes)
                audio_io.seek(0)
                
                # Explicitly specify format for WebM files (browser recordings)
                # pydub sometimes has issues auto-detecting WebM
                if 'webm' in content_type.lower() or file_extension == 'webm':
                    format_name = 'webm'
                elif 'mp3' in content_type.lower() or file_extension == 'mp3':
                    format_name = 'mp3'
                else:
                    format_name = file_extension or None
                
                print(f"📝 Using format: {format_name}")
                
                # Verify BytesIO is at position 0
                if audio_io.tell() != 0:
                    audio_io.seek(0)
                
                # Verify we can read from it
                test_read = audio_io.read(4)
                audio_io.seek(0)
                print(f"🔍 Test read: {test_read.hex() if len(test_read) == 4 else 'insufficient data'}")
                
                # pydub sometimes has issues with BytesIO for WebM files
                # Use a temporary file instead for better compatibility
                temp_file = None
                try:
                    # Create temporary file with proper extension
                    temp_fd, temp_file = tempfile.mkstemp(suffix=f'.{format_name or "webm"}')
                    os.close(temp_fd)  # Close file descriptor, we'll use the path
                    
                    # Write bytes to temp file
                    with open(temp_file, 'wb') as f:
                        f.write(audio_bytes)
                    
                    print(f"📁 Created temp file: {temp_file}")
                    
                    # Load audio from temp file (more reliable than BytesIO for WebM)
                    audio_segment = AudioSegment.from_file(temp_file, format=format_name)
                finally:
                    # Clean up temp file
                    if temp_file and os.path.exists(temp_file):
                        os.unlink(temp_file)
                        print(f"🗑️  Cleaned up temp file")

                # Convert to WAV format in memory
                wav_buffer = io.BytesIO()
                audio_segment.export(wav_buffer, format="wav")
                wav_buffer.seek(0)

                print(f"✅ pydub conversion successful, reading WAV data...")
                # Now use soundfile to read the converted WAV
                audio_array, sample_rate = sf.read(wav_buffer)
                print(f"✅ Audio loaded: {len(audio_array)} samples at {sample_rate}Hz")

            except Exception as e:
                error_msg = str(e)
                print(f"⚠️  pydub failed: {error_msg}")

                # Check if it's an ffmpeg issue
                if "ffmpeg" in error_msg.lower() or "decoder" in error_msg.lower() or "does not exist" in error_msg.lower():
                    raise HTTPException(
                        status_code=500,
                        detail=f"ffmpeg is required for audio conversion. Install with: brew install ffmpeg (macOS) or apt-get install ffmpeg (Linux). Error: {str(e)}"
                    )

                # Try soundfile as fallback
                print(f"🔄 Trying soundfile as fallback...")
                try:
                    audio_array, sample_rate = sf.read(io.BytesIO(audio_bytes))
                    print(f"✅ soundfile fallback successful")
                except Exception as sf_error:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Failed to load audio with both pydub and soundfile. pydub error: {str(e)}, soundfile error: {str(sf_error)}"
                    )
        else:
            # pydub not available, try soundfile only
            print(f"⚠️  pydub not available, trying soundfile...")
            try:
                audio_array, sample_rate = sf.read(io.BytesIO(audio_bytes))
                print(f"✅ soundfile successful")
            except Exception as e:
                raise HTTPException(
                    status_code=400,
                    detail=f"Failed to read audio file. For WebM/MP3 support, install pydub and ffmpeg: pip install pydub && brew install ffmpeg. Error: {str(e)}"
                )

        # Handle stereo audio (convert to mono by averaging channels)
        if len(audio_array.shape) > 1:
            audio_array = np.mean(audio_array, axis=1)

        # Ensure sample rate is 16kHz (required by Wav2Vec2)
        target_sr = 16000
        if sample_rate != target_sr:
            # Simple resampling using librosa if available, otherwise raise error
            try:
                import librosa
                audio_array = librosa.resample(
                    y=audio_array,
                    orig_sr=sample_rate,
                    target_sr=target_sr
                )
            except ImportError:
                raise HTTPException(
                    status_code=400,
                    detail=f"Audio must be 16kHz. Got {sample_rate}Hz. Install librosa for automatic resampling."
                )

        # Process audio through Wav2Vec2 processor
        inputs = processor(
            audio_array,
            sampling_rate=target_sr,
            return_tensors="pt"
        )

        # Generate embeddings
        with torch.no_grad():
            outputs = model(**inputs)

            # Get last hidden state: shape [batch_size, sequence_length, hidden_size]
            # For Wav2Vec2-large, hidden_size is typically 1024
            last_hidden_state = outputs.last_hidden_state

            # Mean pool over the time dimension (dim=1) to get single vector
            # Result shape: [batch_size, hidden_size]
            embedding = torch.mean(last_hidden_state, dim=1)

            # Convert to numpy and then to list
            embedding_list: List[float] = embedding.squeeze().cpu().numpy().tolist()

        return {
            "embedding": embedding_list,
            "dimension": len(embedding_list),
            "sample_rate": target_sr
        }

    except Exception as e:
        print(f"Error processing audio: {e}")
        raise HTTPException(status_code=500, detail=f"Error processing audio: {str(e)}")

@app.get("/")
async def root():
    """Root endpoint with service information."""
    return {
        "service": "Audio Embedding Service",
        "model": MODEL_NAME,
        "endpoints": {
            "POST /embed": "Generate embedding from audio file",
            "GET /health": "Check service health"
        }
    }
