"""Render a private MP3 into stereo WAV tracks in the caller's temporary folder."""
import sys
import torch
import torchaudio
from demucs.apply import apply_model
from demucs.pretrained import get_model

torch.set_num_threads(3)
model = get_model("htdemucs_6s").eval()
audio, rate = torchaudio.load("source.mp3")
audio = torchaudio.functional.resample(audio, rate, model.samplerate)
ref = audio.mean(0)
scale = ref.std().clamp_min(1e-7)
with torch.no_grad():
    stems = apply_model(model, ((audio-ref.mean())/scale)[None], shifts=0, split=True)[0] * scale + ref.mean()
parts = dict(zip(model.sources, stems))
vocals = parts["vocals"]
if sys.argv[1] == "2":
    tracks = {"Vocals": vocals, "Instrumental": audio-vocals}
elif sys.argv[1] == "4":
    tracks = {"Vocals": vocals, "Drums": parts["drums"], "Bass": parts["bass"],
              "Other": parts["other"] + parts["guitar"] + parts["piano"]}
else:
    center = vocals.mean(0, keepdim=True).expand_as(vocals)
    tracks = {"Lead vocal": center, "Backing vocals": vocals-center,
              "Bass": parts["bass"], "Guitar": parts["guitar"], "Drums": parts["drums"],
              "Keys and synths": parts["piano"]+parts["other"]}
for name, data in tracks.items():
    torchaudio.save(name+".wav", data.contiguous(), model.samplerate)
