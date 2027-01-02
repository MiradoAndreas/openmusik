"""Transcribe the private source in the job's temporary directory."""
from basic_pitch.inference import predict

_, midi, _ = predict("source.mp3", midi_tempo=120)
midi.write("notes.mid")
