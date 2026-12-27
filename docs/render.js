/* Original, resolution-independent WebGL illustrations. All coordinates use a 1000×560 flight chart. */
'use strict';
class FlightRenderer {
  constructor(canvas) {
    this.canvas=canvas;
    const gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance'});
    this.gl=gl; this.data=[]; this.colors=new Map();
    this.ctx=gl?null:canvas.getContext('2d');
    if(!gl&&!this.ctx)throw new Error('無法建立圖形畫布。');
    if(gl){
    const shader=(type,source)=>{
      const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p=gl.createProgram();
    gl.attachShader(p,shader(gl.VERTEX_SHADER,`attribute vec2 a; attribute vec4 c; varying vec4 v;
      void main(){gl_Position=vec4(a.x/500.0-1.0,1.0-a.y/280.0,0.0,1.0);v=c;}`));
    gl.attachShader(p,shader(gl.FRAGMENT_SHADER,`precision mediump float;varying vec4 v;void main(){gl_FragColor=v;}`));
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);this.program=p;this.buf=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);
    this.a=gl.getAttribLocation(p,'a');this.c=gl.getAttribLocation(p,'c');
    gl.enableVertexAttribArray(this.a);gl.enableVertexAttribArray(this.c);
    gl.vertexAttribPointer(this.a,2,gl.FLOAT,false,24,0);
    gl.vertexAttribPointer(this.c,4,gl.FLOAT,false,24,8);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    }
    let seed=821;const rand=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};
    this.stars=Array.from({length:140},()=>[rand()*1100,rand()*350,rand()*1.8+0.5,rand()]);
    this.clouds=Array.from({length:26},()=>[rand()*1700,350+rand()*210,25+rand()*65,rand()]);
  }
  col(h,alpha=1){
    if(Array.isArray(h))return [h[0],h[1],h[2],alpha];
    if(!this.colors.has(h)){const n=parseInt(h.replace('#',''),16);this.colors.set(h,[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]);}
    return [...this.colors.get(h),alpha];
  }
  vertex(p,c){this.data.push(p[0],p[1],...c);}
  css(c){return typeof c==='string'?'#'+c.replace('#',''):'rgb('+c.slice(0,3).map(v=>Math.round(v*255)).join(',')+')';}
  tri(a,b,c,color,alpha=1){
    if(this.ctx){this.poly([a,b,c],color,alpha);return;}
    const k=this.col(color,alpha);this.vertex(a,k);this.vertex(b,k);this.vertex(c,k);
  }
  poly(points,color,alpha=1){
    if(points.length<3)return;
    if(this.ctx){
      const g=this.ctx;g.globalAlpha=alpha;g.fillStyle=this.css(color);g.beginPath();
      g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);
      g.closePath();g.fill();g.globalAlpha=1;return;
    }
    // Ear clipping preserves the cut-outs of wing silhouettes.
    const ids=points.map((_,i)=>i);
    let area=0;for(let i=0;i<points.length;i++){let a=points[i],b=points[(i+1)%points.length];area+=a[0]*b[1]-b[0]*a[1];}
    const sign=area>=0?1:-1;
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    let guard=0;
    while(ids.length>3&&guard++<100){
      let cut=false;
      for(let i=0;i<ids.length;i++){
        let a=points[ids[(i+ids.length-1)%ids.length]],b=points[ids[i]],c=points[ids[(i+1)%ids.length]];
        if(sign*cross(a,b,c)<=0.00001)continue;
        let inside=false;
        for(let j=0;j<ids.length;j++){
          if(j===i||j===(i+1)%ids.length||j===(i+ids.length-1)%ids.length)continue;
          let p=points[ids[j]];
          if(sign*cross(a,b,p)>=0&&sign*cross(b,c,p)>=0&&sign*cross(c,a,p)>=0){inside=true;break;}
        }
        if(inside)continue;
        this.tri(a,b,c,color,alpha);ids.splice(i,1);cut=true;break;
      }
      if(!cut)break;
    }
    if(ids.length===3)this.tri(points[ids[0]],points[ids[1]],points[ids[2]],color,alpha);
  }
  rect(x,y,w,h,c,a=1){
    if(this.ctx){const g=this.ctx;g.globalAlpha=a;g.fillStyle=this.css(c);g.fillRect(x,y,w,h);g.globalAlpha=1;return;}
    this.tri([x,y],[x+w,y],[x+w,y+h],c,a);this.tri([x,y],[x+w,y+h],[x,y+h],c,a);
  }
  gradient(y1,y2,c1,c2){
    if(this.ctx){const g=this.ctx,grad=g.createLinearGradient(0,y1,0,y2);grad.addColorStop(0,this.css(c1));grad.addColorStop(1,this.css(c2));g.fillStyle=grad;g.fillRect(0,y1,1000,y2-y1);return;}
    const a=this.col(c1),b=this.col(c2);
    for(const [p,c] of [[[0,y1],a],[[1000,y1],a],[[1000,y2],b],[[0,y1],a],[[1000,y2],b],[[0,y2],b]])this.vertex(p,c);
  }
  ellipse(x,y,rx,ry,c,a=1,n=20){
    if(this.ctx){const g=this.ctx;g.globalAlpha=a;g.fillStyle=this.css(c);g.beginPath();g.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,Math.PI*2);g.fill();g.globalAlpha=1;return;}
    let k=this.col(c,a);
    for(let i=0;i<n;i++){
      let t=i*2*Math.PI/n,u=(i+1)*2*Math.PI/n;
      this.vertex([x,y],k);this.vertex([x+Math.cos(t)*rx,y+Math.sin(t)*ry],k);this.vertex([x+Math.cos(u)*rx,y+Math.sin(u)*ry],k);
    }
  }
  line(x,y,X,Y,width,c,a=1){
    if(this.ctx){const g=this.ctx;g.globalAlpha=a;g.strokeStyle=this.css(c);g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();g.globalAlpha=1;return;}
    let l=Math.hypot(X-x,Y-y)||1,dx=-(Y-y)/l*width/2,dy=(X-x)/l*width/2;
    this.tri([x+dx,y+dy],[X+dx,Y+dy],[X-dx,Y-dy],c,a);
    this.tri([x+dx,y+dy],[X-dx,Y-dy],[x-dx,y-dy],c,a);
  }
  shape(x,y,s,pts,c,a=1){this.poly(pts.map(([u,v])=>[x+u*s,y+v*s]),c,a);}
  gear(x,y,r,t,c){
    const pts=[];
    for(let i=0;i<48;i++){let a=t+i*Math.PI/24,rr=r*(i%4<2?1:.79);pts.push([x+Math.cos(a)*rr,y+Math.sin(a)*rr]);}
    // Radial triangles also handle the concave tooth profile.
    for(let i=0;i<48;i++)this.tri([x,y],pts[i],pts[(i+1)%48],c);
    this.ellipse(x,y,r*.48,r*.48,'243e50');this.ellipse(x,y,r*.20,r*.20,'e6be79');
  }
  island(x,y,s,t){
    const P=(p,c)=>this.shape(x,y,s,p,c);
    P([[-98,0],[-68,-16],[-12,-24],[63,-16],[98,0],[76,27],[40,38],[9,83],[-14,56],[-46,48],[-78,24]],'1d4358');
    P([[-91,3],[-34,9],[12,14],[84,3],[66,29],[32,38],[9,76],[-17,47],[-59,35]],'527c86');
    P([[-34,9],[12,14],[9,76],[-17,47]],'365a6c');
    P([[12,14],[84,3],[66,29],[32,38],[9,76]],'2a5063');
    P([[-98,0],[-64,-17],[-12,-24],[63,-16],[98,0],[55,11],[0,17],[-60,12]],'477d74');
    P([[-89,-2],[-57,-16],[-12,-21],[58,-13],[89,-1],[48,7],[-7,11],[-62,6]],'8bbca0');
    P([[-43,-15],[-39,-45],[-19,-49],[-13,-17]],'446878');
    P([[-44,-44],[-31,-58],[-15,-48],[-20,-42]],'e1ad6a');
    P([[18,-12],[20,-39],[45,-37],[51,-12]],'bd865f');
    P([[15,-38],[30,-52],[50,-39],[45,-34]],'eac783');
    if(s>.55){
      this.gear(x-29*s,y-36*s,13*s,t*.28,'e6bd78');
      this.line(x+35*s,y-38*s,x+35*s,y-62*s,2*s,'385969');
      this.shape(x+35*s,y-62*s,s,[[0,0],[19,5],[0,9]],'f0c477');
    }
  }
  ship(x,y,s=1,variant=0,t=0){
    const dir=variant===0?1:-1;
    const P=(pts,c)=>this.poly(pts.map(([u,v])=>[x+u*s*dir,y+v*s]),c);
    const body=variant===0?'338d9c':['b86457','ae8054','758cac','9a6e91','6e9c8b','bb7352','8d805c'][variant-1]||'b86457';
    // Engine exhaust, silhouette, wings, fuselage and cockpit.
    P([[-34,-5],[-59,-3],[-45,1],[-66,7],[-34,6]],'f5bc69');
    P([[-33,-8],[-24,-15],[-14,-38],[7,-29],[17,-12],[36,-4],[46,2],[21,12],[3,17],[-19,35],[-27,24],[-24,12],[-42,7]],'203c51');
    P([[-27,-10],[-17,-32],[1,-26],[12,-11],[-1,-5]],body);
    P([[-17,-32],[1,-26],[10,-13],[-6,-16]],'acd7ce');
    P([[-22,10],[-25,25],[-18,30],[1,14],[13,9]],body);
    P([[-17,15],[-19,24],[-7,16],[2,10]],'a7d4cc');
    P([[-39,3],[-22,-8],[-8,-13],[15,-10],[36,-3],[42,2],[19,10],[-5,13],[-25,8]],body);
    P([[-34,2],[-15,-8],[12,-8],[32,-2],[18,1],[-8,1]],'b8d8cf');
    P([[-28,6],[-4,8],[22,5],[13,10],[-6,12]],'385b69');
    P([[-4,-9],[4,-18],[16,-15],[25,-7],[13,-5]],'203d54');
    P([[0,-10],[6,-15],[14,-13],[20,-8],[11,-8]],'79c9d1');
    P([[7,-14],[13,-12],[15,-10],[6,-11]],'dbf1db');
    this.ellipse(x-24*s*dir,y+1*s,5*s,5*s,'e1ad6a',1,12);
    this.ellipse(x-24*s*dir,y+1*s,2*s,2*s,'304f60',1,10);
    this.line(x-8*s*dir,y+5*s,x+7*s*dir,y+5*s,1.5*s,'e9c280');
    if(variant>0)this.gear(x-13*s*dir,y-21*s,5*s,t,'e5b77a');
  }
  boss(x,y,s,t){
    const P=(pts,c)=>this.shape(x,y,s,pts,c);
    P([[-92,-17],[-68,-40],[-32,-46],[-12,-63],[21,-56],[36,-33],[71,-26],[92,-7],[85,17],[59,34],[29,38],[-5,53],[-55,39],[-87,17]],'1b354a');
    P([[-86,-15],[-61,-33],[-25,-36],[0,-46],[44,-25],[78,-15],[86,2],[49,21],[-31,29],[-73,14]],'956b58');
    P([[-80,-18],[-55,-34],[-26,-35],[-10,-53],[19,-49],[36,-28],[68,-21],[77,-10],[39,-4],[-35,-1]],'e3b477');
    P([[-73,12],[-25,24],[44,15],[73,4],[58,26],[26,33],[-8,44],[-52,32]],'4c7280');
    P([[-24,-31],[-9,-48],[15,-43],[29,-25]],'6aa5a8');
    for(let i=0;i<6;i++){this.rect(x+(-58+i*19)*s,y-13*s,12*s,9*s,'31566c');this.rect(x+(-56+i*19)*s,y-12*s,8*s,3*s,'9ed8cf');}
    this.gear(x-51*s,y+12*s,15*s,t,'efc27d');this.gear(x+45*s,y+13*s,13*s,-t,'efc27d');
    this.ellipse(x+77*s,y-4*s,11*s,11*s,'263c54');
    this.ellipse(x+77*s,y-4*s,7*s,7*s,'7de2d2');
  }
  crystal(x,y,color,t){
    const cs=['f17862','63cde9','f7ca61'];let c=cs[color];
    this.ellipse(x,y,17,17,c,.13,16);
    this.shape(x,y,1,[[-10,-3],[0,-15],[10,-3],[7,7],[0,15],[-8,6]],'27475b');
    this.shape(x,y,1,[[-8,-3],[0,-13],[8,-3],[0,12]],c);
    this.shape(x,y,1,[[0,-13],[0,12],[-8,-3]],'d9f1dc');
    this.line(x-13,y+Math.sin(t*3)*2,x-17,y+Math.sin(t*3)*2,1,c,.8);
  }
  draw(state){
    const gl=this.gl,canvas=this.canvas;
    const dpr=Math.min(window.devicePixelRatio||1,2),w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
    if(w&&h&&(canvas.width!==w||canvas.height!==h)){canvas.width=w;canvas.height=h;}
    if(gl){gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(.06,.12,.19,1);gl.clear(gl.COLOR_BUFFER_BIT);}
    else this.ctx.setTransform(canvas.width/1000,0,0,canvas.height/560,0,0);
    this.data=[];let t=state.time;
    this.gradient(0,220,'12253e','376c83');this.gradient(220,560,'376c83','b2d9c0');
    this.ellipse(814,113,64,64,'f0d398',.12,48);this.ellipse(814,113,47,47,'f0d398',.9,48);
    for(const [x,y,r,z] of this.stars){let xx=((x-t*(2+z*5))%1100+1100)%1100;this.rect(xx,y,r,r,'d5e8da',.35+z*.5);}
    for(let i=0;i<5;i++){let x=((i*305-t*10)%1525+1525)%1525-110;this.island(x,310+(i%2)*32,.55+(i%3)*.13,t);}
    for(const [x,y,r,z] of this.clouds){
      let xx=((x-t*(10+z*13))%1700+1700)%1700-100;
      this.ellipse(xx,y,r,r*.14,'d7e8cf',.24+z*.12,18);
      this.ellipse(xx-r*.2,y-r*.09,r*.55,r*.16,'d7e8cf',.20+z*.12,16);
      this.line(xx-r*1.4,y+5,xx+r*1.1,y+5,1,'e3ead3',.3);
    }
    if(state.mode==='menu'||state.mode==='atlas'){
      this.island(805,422,1.32,t);
      this.ship(735,240+Math.sin(t*1.7)*5,2.15,0,t);
      this.crystal(905,280+Math.sin(t*2)*6,1,t);
    } else {
      for(const e of state.enemies){if(e.boss)this.boss(e.x,e.y,1.13,t);else this.ship(e.x,e.y,.57+e.type*.035,e.type+1,t*2);}
      for(const p of state.pickups){if(p.kind==='repair'){
        this.ellipse(p.x,p.y,13,13,'e8c178');this.rect(p.x-7,p.y-2,14,4,'294a61');this.rect(p.x-2,p.y-7,4,14,'294a61');
      }else this.crystal(p.x,p.y,p.color,t);}
      const colors=['f7846b','70d5e5','f4cd69'];
      for(const b of state.bullets){
        const c=b.enemy?'fa8a67':colors[b.color];
        if(b.enemy){this.ellipse(b.x,b.y,b.r+2,b.r+2,c,.22,10);this.ellipse(b.x,b.y,b.r,b.r,c,1,10);}
        else {this.line(b.x-13,b.y,b.x,b.y,b.r*1.5,c,.38);this.ellipse(b.x,b.y,b.r+3,b.r,c,.45,12);this.ellipse(b.x,b.y,b.r,b.r*.7,'e6f5df',1,10);}
      }
      if(state.player && state.player.hp>0){
        const p=state.player;
        if(p.invul>0)this.ellipse(p.x,p.y,28,22,'8ee2cd',.3);
        if(p.charge>.45)this.ellipse(p.x+24,p.y,5+p.charge*5,5+p.charge*5,colors[p.color],.5);
        this.ship(p.x,p.y,.67,0,t);
      }
      for(const p of state.particles)this.ellipse(p.x,p.y,p.life*5+1,p.life*3+1,p.color,Math.min(1,p.life*2),8);
      if(state.flash>0)this.rect(0,0,1000,560,'9eece4',state.flash*.5);
    }
    if(gl){gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.data),gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,this.data.length/6);}
  }
}
window.FlightRenderer=FlightRenderer;
