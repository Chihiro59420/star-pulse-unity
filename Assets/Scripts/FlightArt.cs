using UnityEngine;

// Original raster illustrations, generated locally without external assets.
public sealed class FlightArt
{
    const int W = 96, H = 72;
    Color32[] pixels = new Color32[W * H];
    public static Color Hex(string hex) {
        ColorUtility.TryParseHtmlString("#" + hex, out Color c); return c;
    }
    void Dot(int x, int y, Color c) {
        if (x >= 0 && x < W && y >= 0 && y < H) pixels[(H-1-y)*W+x] = c;
    }
    void Poly(string color, params int[] p) {
        Color c = Hex(color);
        for (int y=0;y<H;y++) for (int x=0;x<W;x++) {
            bool inside=false;
            for(int i=0,j=p.Length-2;i<p.Length;j=i,i+=2) {
                if ((p[i+1]>y)!=(p[j+1]>y) &&
                    x < (p[j]-p[i])*(y-p[i+1])/(float)(p[j+1]-p[i+1])+p[i]) inside=!inside;
            }
            if(inside) Dot(x,y,c);
        }
    }
    void Oval(string color,int cx,int cy,int rx,int ry) {
        Color c=Hex(color);
        for(int y=cy-ry;y<=cy+ry;y++) for(int x=cx-rx;x<=cx+rx;x++)
            if ((x-cx)*(x-cx)/(float)(rx*rx)+(y-cy)*(y-cy)/(float)(ry*ry)<=1) Dot(x,y,c);
    }
    public Texture2D Make(int kind) {
        pixels = new Color32[W*H];
        if(kind==0) { // Flight craft
            Poly("172e48",3,36,23,26,33,7,57,13,69,26,91,35,70,43,54,62,28,65,37,44);
            Poly("258b9a",8,35,32,27,39,12,55,17,65,28,86,35,59,40,46,55,31,59,40,40);
            Poly("a4e5de",17,33,35,29,42,15,54,19,61,28,76,33,48,34);
            Poly("f5c870",39,38,59,36,48,47,35,52);
            Poly("163e60",40,26,45,19,53,22,60,29,46,30);
            Poly("a4eff3",44,25,47,21,53,24,56,28,47,27);
            Poly("fa925e",4,34,18,31,14,37,3,40);
        } else if(kind==7) { // Floating citadel
            Poly("172d47",3,32,15,15,34,17,41,5,63,10,70,19,89,22,95,37,80,55,59,64,25,58,8,46);
            Poly("ad735a",6,35,29,30,60,29,91,31,81,48,61,58,28,52,13,45);
            Poly("edba6d",7,29,27,20,41,22,44,10,62,14,70,23,88,26,91,34,65,39,25,37);
            for(int x=19;x<82;x+=15) { Poly("335879",x,28,x+8,26,x+8,34,x,35); }
            Oval("355673",54,17,9,9); Oval("f4cf81",54,17,6,6);
            Poly("fff1b8",52,4,56,4,57,30,51,30);
        } else if(kind==8) { // Crystal
            Poly("162e48",48,3,73,23,69,48,48,69,25,48,22,23);
            Poly("64c8d2",48,7,68,24,63,46,48,64,29,46,27,24);
            Poly("c0f1e8",48,7,48,61,29,25);
            Poly("3594ae",48,7,68,24,48,38);
        } else if(kind==9) { // Repair pickup
            Oval("1a334c",48,36,27,29); Oval("ecbc69",48,36,23,25);
            Poly("285978",43,17,52,17,52,30,63,30,63,41,52,41,52,54,43,54,43,41,32,41,32,30,43,30);
        } else {
            int k=kind%6;
            string[] tones={"d77962","b89958","829fc5","c6859e","8cb89e","d69a65"};
            Poly("192d48",4,35,19,24,27,9+k,48,16,68,20,91,35,70,49,48,55+k,24,61,17,45);
            Poly(tones[k],8,35,25,26,31,14+k,47,21,67,25,85,35,67,43,46,49,28,54,22,40);
            Poly("f2c78b",13,34,34,23,47,24,70,30,82,35,51,33,29,36);
            Oval("223c59",47,29,12,8); Oval("91d8dc",46,27,8,4);
            Poly("385473",24,35,40,39,30,50,23,47);
            if(k%2==0) { Oval("273f58",30,20,10,6); Oval("edaf68",30,19,6,3); }
            else { Poly("34516c",22,26,14,16,24,13,35,24); }
        }
        var t=new Texture2D(W,H,TextureFormat.RGBA32,false);
        t.filterMode=FilterMode.Bilinear; t.wrapMode=TextureWrapMode.Clamp;
        t.SetPixels32(pixels); t.Apply(); return t;
    }
}
