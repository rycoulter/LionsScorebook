// Read-only. Rect is the transformed artwork itself, never its outer viewport.
const sprayField = (() => {
  const project = ({x,y}, rect) => ({
    x: rect.left + rect.width*x/100, y: rect.top + rect.height*y/100
  });
  const inverse = ({x,y}, rect) => ({
    x: (x-rect.left)*100/rect.width, y: (y-rect.top)*100/rect.height
  });

  const branded = "assets/branding/oakmont-field-v6-legacy-compatible.svg";
  const plain = "assets/branding/oakmont-field-v6-plain.svg";

  // Gaussian kernels in the unchanged 4:3 image plane. Sparse contacts stay cool.
  function density(rows) {
    const width=400, height=300, sigma=13, radius=3*sigma;
    const field=new Float32Array(width*height);
    let peak=5;
    for(const row of rows){
      const {x,y}=project(row,{left:0,top:0,width,height});
      for(let j=Math.max(0,Math.floor(y-radius));j<Math.min(height,y+radius);j++){
        for(let i=Math.max(0,Math.floor(x-radius));i<Math.min(width,x+radius);i++){
          const d=(i+.5-x)**2+(j+.5-y)**2;
          if(d>radius**2) continue;
          const k=j*width+i;
          field[k]+=Math.exp(-d/(2*sigma*sigma));
          peak=Math.max(peak,field[k]);
        }
      }
    }
    const pixels=new Uint8ClampedArray(field.length*4);
    const bands=[[59,130,246,68],[59,130,246,122],[242,201,76,143],[242,201,76,173],[229,72,77,183],[229,72,77,211]];
    field.forEach((v,k)=>{
      const t=v/peak;
      if(t>=.025)pixels.set(bands[t>=.9?5:t>=.7?4:t>=.5?3:t>=.3?2:t>=.1?1:0],4*k);
    });
    return {pixels,width,height};
  }

  function paint(stage, rows, mode, watermark = true) {
    const source = watermark ? branded : plain;
    stage.innerHTML = '<img draggable="false" alt="Baseball field" src="' + source + '">';
    if (!rows.length) return;
    if (mode === "zones") {
      // Match sprayZone partitions. Labels are counts, not event positions.
      for (const [top,bottom,edges] of [[0,69,[0,35,46,54,65,100]],[69,100,[0,42,58,100]]]) {
        edges.slice(1).forEach((right,i) => {
          const left = edges[i];
          const name = sprayZone((left+right)/2,(top+bottom)/2);
          const count = rows.filter(r => sprayZone(r.x,r.y) === name).length;
          const cell = document.createElement("span");
          cell.className = "sf-zone";
          cell.style.cssText = `left:${left}%;top:${top}%;width:${right-left}%;height:${bottom-top}%;background:rgba(3,22,45,${0.18+0.65*count/rows.length})`;
          cell.title = name + ": " + count;
          cell.innerHTML = '<b aria-label="'+ cell.title +'">'+count+'</b>';
          stage.append(cell);
        });
      }
    } else if (mode === "heat") {
      const canvas = document.createElement("canvas");
      const {pixels,width,height}=density(rows);
      canvas.width=width;
      canvas.height=height;
      canvas.getContext("2d").putImageData(new ImageData(pixels,width,height),0,0);
      stage.append(canvas);
    } else {
      stage.insertAdjacentHTML("beforeend", rows.map(r =>
        `<span aria-hidden="true" class="sf-pin ${r.kind}" data-point="${r.id}" style="left:${r.x}%;top:${r.y}%"></span>`).join(""));
    }
  }

  function viewport(stage) {
    const box = stage.parentElement;
    const pointers = new Map();
    let scale = 1, x = 0, y = 0, moved = false, start;
    function transform(next, anchor, dx = 0, dy = 0) {
      const rect = box.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ratio = Math.max(1, Math.min(4,next))/scale;
      scale *= ratio;
      const constrain = (v,size) => Math.min(0,Math.max(size*(1-scale),v));
      x = constrain(x*rect.width*ratio+(anchor?.x ?? rect.width/2)*(1-ratio)+dx,rect.width)/rect.width;
      y = constrain(y*rect.height*ratio+(anchor?.y ?? rect.height/2)*(1-ratio)+dy,rect.height)/rect.height;
      stage.style.transform = `translate(${100*x}%,${100*y}%) scale(${scale})`;
      stage.style.setProperty("--pin-scale",1/scale);
    }
    function gesture(e) {
      const rect = box.getBoundingClientRect();
      pointers.set(e.pointerId,{x:e.clientX-rect.left,y:e.clientY-rect.top});
      const [a,b=a] = pointers.values();
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(b.x-a.x,b.y-a.y)};
    }
    box.onpointerdown = e => {
      if (!box.closest("dialog[open]")) return;
      box.setPointerCapture(e.pointerId);
      moved = pointers.size > 0;
      start = gesture(e);
    };
    box.onpointermove = e => {
      if (!pointers.has(e.pointerId)) return;
      const now = gesture(e);
      if (start) {
        const dx = now.x-start.x, dy = now.y-start.y;
        if (!moved && Math.hypot(dx,dy)<4) return;
        moved = true;
        transform(start.d && now.d ? scale*now.d/start.d : scale,start,dx,dy);
      }
      start = now;
    };
    box.onpointerup = box.onpointercancel = e => { pointers.delete(e.pointerId); start = null; };
    return {
      dragged: () => moved,
      reset() { pointers.clear(); moved = false; transform(1); },
      zoom(factor) { transform(scale*factor); },
      pan(dx,dy) { transform(scale,null,dx,dy); }
    };
  }
  return {project,inverse,paint,viewport,density};
})();
