import whisper
import sys
import json

AUDIO_PATH = sys.argv[1]

model = whisper.load_model("base")
result = model.transcribe(AUDIO_PATH)

def format_time(seconds):
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    return f"{hours:02}:{minutes:02}:{secs:02}"

formatted_transcription = []
for segment in result["segments"]:
    start_time = format_time(segment["start"])
    end_time = format_time(segment["end"])
    text = segment["text"]
    formatted_transcription.append(f"{start_time} - {end_time} = {text}")

print(json.dumps(formatted_transcription, indent=2))