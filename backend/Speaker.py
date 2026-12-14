import time
import requests
import json
import sys
import spacy
import re  
from pydub import AudioSegment

# Load NLP model for speaker name detection
nlp = spacy.load("en_core_web_sm")

# AssemblyAI API Key
API_KEY = "22f1967d0cab4a28826a48c81a577cee"

def format_timestamp(seconds):
    """Converts seconds into HH:MM:SS format."""
    seconds = int(seconds)
    hours = seconds // 3600
    minutes = (seconds % 3600) // 60
    secs = seconds % 60
    return f"{hours:02d}:{minutes:02d}:{secs:02d}"

def get_audio_duration(file_path):
    """Returns the duration of the audio file in seconds."""
    try:
        audio = AudioSegment.from_file(file_path)  
        return len(audio) / 1000  
    except Exception as e:
        print(f"Error getting audio duration: {e}")
        sys.exit(1)

def extract_names(text):
    """Extracts possible names using NLP."""
    doc = nlp(text)
    names = [ent.text for ent in doc.ents if ent.label_ == "PERSON"]
    return names[0] if names else "Unknown"

def process_transcription(transcription, audio_duration):
    transcription_output = []
    speaker_names = {}  # To store dynamically assigned speaker names

    for utterance in transcription.get("utterances", []):
        start_time = max(0, min(utterance.get("start", 0) / 1000, audio_duration))
        end_time = max(start_time, min(utterance.get("end", start_time + 1) / 1000, audio_duration))

        if start_time >= end_time:
            end_time = start_time + 0.5  

        speaker_id = f"Speaker {utterance.get('speaker', 'Unknown')}"
        segment_text = utterance.get("text", "").strip()

        if not segment_text:
            continue

        if speaker_id not in speaker_names:
            speaker_names[speaker_id] = extract_names(segment_text)  

        speaker_label = f"{speaker_id}: {speaker_names[speaker_id]}"

        sentences = re.split(r"(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=\.|\?)\s", segment_text)
        num_sentences = len(sentences)
        time_per_sentence = (end_time - start_time) / max(num_sentences, 1)

        for i, sentence in enumerate(sentences):
            if sentence.strip():
                sentence_start = start_time + (i * time_per_sentence)
                sentence_end = min(sentence_start + time_per_sentence, audio_duration)

                formatted_output = f"{format_timestamp(sentence_start)} - {format_timestamp(sentence_end)} ({speaker_label}): {sentence.strip()}."
                transcription_output.append(formatted_output)

    return transcription_output

def transcribe_audio(file_path):
    headers = {"authorization": API_KEY}
    upload_url = "https://api.assemblyai.com/v2/upload"

    try:
        with open(file_path, "rb") as f:
            response = requests.post(upload_url, headers=headers, files={"audio": f})  # Corrected key name
        response.raise_for_status()

        audio_url = response.json().get("upload_url")
        if not audio_url:
            raise ValueError("Upload failed, no URL returned.")
    except Exception as e:
        print(f"Error uploading audio file: {str(e)}")
        sys.exit(1)

    transcript_request = {
        "audio_url": audio_url,
        "speaker_labels": True, 
        "punctuate": True,   
        "format_text": False  
    }
    
    try:
        response = requests.post("https://api.assemblyai.com/v2/transcript", json=transcript_request, headers=headers)
        response.raise_for_status()
        transcript_id = response.json().get("id")
        if not transcript_id:
            raise ValueError("No transcript ID received.")
    except Exception as e:
        print(f"Error requesting transcription: {str(e)}")
        sys.exit(1)

    transcript_url = f"https://api.assemblyai.com/v2/transcript/{transcript_id}"

    while True:
        try:
            response = requests.get(transcript_url, headers=headers)
            response.raise_for_status()
            data = response.json()
            
            if data.get("status") == "completed":
                return data
            elif data.get("status") == "failed":
                raise RuntimeError("Transcription failed.")
        except requests.exceptions.RequestException as e:
            print(f"Error checking transcription status: {str(e)}")
        
        time.sleep(5)  

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python Speaker.py <audio_file>")
        sys.exit(1)

    audio_file_path = sys.argv[1]
    audio_duration = get_audio_duration(audio_file_path)
    transcription_data = transcribe_audio(audio_file_path)
    formatted_transcription = process_transcription(transcription_data, audio_duration)

    output = {"transcription": formatted_transcription}
    print(json.dumps(output, indent=2))