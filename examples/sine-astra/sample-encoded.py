"""Native-size ordered review samples decoded from the final H.264 movie."""
from pathlib import Path
import av

ROOT=Path(__file__).absolute().parents[2]
OUT=ROOT/'output/sine-astra'
dest=OUT/'encoded-review'
dest.mkdir(exist_ok=True)
times=[0,1.8,2.2,3.2,4.8,7,8,9.3,11,12.5,13.5,14,14.5,15,15.5,16,16.7,17.3,18.6,19.4,20.6,20.8,21,21.2,21.4,21.6,21.8,23.1,23.4,23.7,24,24.3,24.6,24.8,27,29.9]
indices={round(t*30):t for t in times}
with av.open(str(OUT/'film.mp4')) as container:
    for i,frame in enumerate(container.decode(video=0)):
        if i in indices:
            frame.to_image().save(dest/f'frame-{indices[i]:04.1f}.png')
print(f'Decoded {len(indices)} native frames from final H.264 movie.')
