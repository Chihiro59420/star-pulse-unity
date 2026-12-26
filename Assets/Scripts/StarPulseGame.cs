using System.Collections.Generic;
using UnityEngine;

public sealed class StarPulseGame : MonoBehaviour
{
    const float W=960, H=540, Top=58, Bottom=512, Pi=Mathf.PI;
    enum Screen { Menu, Flight, Pause, Clear, Lost, Gallery }
    Screen screen=Screen.Menu, galleryReturn=Screen.Menu;
    int module, players=1, score, kills, maxLevel, switches;
    bool sound=true;
    float elapsed, spawnClock, bossTime, flash, menuTime;
    int wave;
    class Pilot {
        public Vector2 pos;
        public int hp=100, shield=100, level=1, color, emp=3;
        public float cooldown, charge, invul, sinceHit, pulse, shieldFraction;
        public bool firing;
    }
    class Shot {
        public Vector2 pos, vel;
        public float radius, life;
        public int damage, color;
        public bool hostile, piercing;
        public readonly HashSet<Enemy> hit = new HashSet<Enemy>();
    }
    class Enemy {
        public Vector2 pos, origin;
        public float age, fire;
        public int type, hp, maxHp;
        public bool boss, shield;
    }
    class Pickup { public Vector2 pos; public int color; public float age, shiftDelay; }
    class Spark { public Vector2 pos, vel; public float life, max; public int color; }
    readonly List<Pilot> pilots=new List<Pilot>();
    readonly List<Shot> shots=new List<Shot>();
    readonly List<Enemy> enemies=new List<Enemy>();
    readonly List<Pickup> pickups=new List<Pickup>();
    readonly List<Spark> sparks=new List<Spark>();
    readonly Texture2D[] art=new Texture2D[16];
    readonly Color[] hues={ new Color(1,.40f,.30f), new Color(.24f,.82f,1), new Color(1,.78f,.25f) };
    readonly List<Vector3> stars=new List<Vector3>();
    Texture2D white;
    AudioSource audioSource;
    AudioClip[] tones;
    GUIStyle title, label, small, button, center;
    Color ink= new Color(.045f,.10f,.18f), pale= new Color(.86f,.95f,.94f), gold= new Color(1,.79f,.42f);
    static readonly string[] modules={"Shield relay","Magnetic field","Overdrive core"};
    static readonly string[] weapons={"VULCAN","PLASMA","HIVE"};
    void Awake() {
        for(int i=0;i<art.Length;i++) art[i]=new FlightArt().Make(i);
        white=new Texture2D(1,1); white.SetPixel(0,0,Color.white); white.Apply();
        var rng=new System.Random(27);
        for(int i=0;i<115;i++) stars.Add(new Vector3((float)rng.NextDouble()*W,(float)rng.NextDouble()*310,1+(float)rng.NextDouble()*2));
        audioSource=gameObject.AddComponent<AudioSource>();
        audioSource.playOnAwake=false;
        tones=new AudioClip[4];
        float[] freqs={690,360,180,920};
        for(int k=0;k<4;k++) {
            int count=4410; float[] data=new float[count];
            for(int i=0;i<count;i++) {
                float t=i/44100f, env=Mathf.Sin(Pi*i/count);
                data[i]=.18f*env*Mathf.Sin(2*Pi*(freqs[k]*t+(k==2?-500:180)*t*t*5));
            }
            tones[k]=AudioClip.Create("Pulse "+k,count,1,44100,false);
            tones[k].SetData(data,0);
        }
    }
    void Sfx(int n) { if(sound && audioSource!=null) audioSource.PlayOneShot(tones[n],.55f); }
    void StartFlight() {
        pilots.Clear(); shots.Clear(); enemies.Clear(); pickups.Clear(); sparks.Clear();
        elapsed=spawnClock=bossTime=flash=0; score=kills=switches=wave=0; maxLevel=1;
        for(int i=0;i<players;i++) pilots.Add(new Pilot { pos=new Vector2(125,245+i*75), level=module==2?2:1 });
        maxLevel=pilots[0].level; screen=Screen.Flight; Sfx(3);
    }
    void Update() {
        float dt=Mathf.Min(Time.unscaledDeltaTime,.05f);
        menuTime+=dt;
        if(Input.GetKeyDown(KeyCode.P) || Input.GetKeyDown(KeyCode.Escape)) {
            if(screen==Screen.Flight) screen=Screen.Pause;
            else if(screen==Screen.Pause) screen=Screen.Flight;
            else if(screen==Screen.Gallery) screen=galleryReturn;
        }
        if(screen!=Screen.Flight) return;
        elapsed+=dt; flash=Mathf.Max(0,flash-dt);
        for(int i=0;i<pilots.Count;i++) UpdatePilot(pilots[i],i,dt);
        bool alive=false; foreach(var p in pilots) if(p.hp>0) alive=true;
        if(!alive) { screen=Screen.Lost; Sfx(2); return; }
        if(elapsed<105) {
            spawnClock-=dt;
            if(spawnClock<=0) {
                int type=wave%7;
                if(type==6) SpawnEnemy(6, 285);
                else {
                    int count=type==3?2:3;
                    for(int n=0;n<count;n++) SpawnEnemy(type,105+((wave*73+n*91)%350),n*43);
                }
                wave++; spawnClock=type==6?3.8f:2.15f;
            }
        } else if(bossTime==0) {
            bossTime=.001f;
            enemies.Add(new Enemy { pos=new Vector2(1030,280), origin=new Vector2(790,280), hp=1800,maxHp=1800,boss=true,fire=1 });
            Sfx(2);
        } else bossTime+=dt;
        UpdateEnemies(dt);
        UpdateShots(dt);
        UpdatePickups(dt);
        for(int i=sparks.Count-1;i>=0;i--) {
            var s=sparks[i]; s.pos+=s.vel*dt; s.life-=dt;
            if(s.life<=0) sparks.RemoveAt(i);
        }
    }
    void UpdatePilot(Pilot p,int index,float dt) {
        if(p.hp<=0) return;
        bool two=players==2 && index==1;
        float x=0,y=0;
        if(two) {
            if(Input.GetKey(KeyCode.RightArrow)) x++; if(Input.GetKey(KeyCode.LeftArrow)) x--;
            if(Input.GetKey(KeyCode.DownArrow)) y++; if(Input.GetKey(KeyCode.UpArrow)) y--;
        } else {
            if(Input.GetKey(KeyCode.D)||(players==1 && Input.GetKey(KeyCode.RightArrow))) x++;
            if(Input.GetKey(KeyCode.A)||(players==1 && Input.GetKey(KeyCode.LeftArrow))) x--;
            if(Input.GetKey(KeyCode.S)||(players==1 && Input.GetKey(KeyCode.DownArrow))) y++;
            if(Input.GetKey(KeyCode.W)||(players==1 && Input.GetKey(KeyCode.UpArrow))) y--;
        }
        p.pos+=Vector2.ClampMagnitude(new Vector2(x,y),1)*255*dt;
        p.pos.x=Mathf.Clamp(p.pos.x,35,W-35); p.pos.y=Mathf.Clamp(p.pos.y,Top+24,Bottom-22);
        bool fire=two?Input.GetKey(KeyCode.Z):Input.GetKey(KeyCode.Space)||Input.GetKey(KeyCode.J)||(! (players==2) && Input.GetKey(KeyCode.Z));
        bool release=two?Input.GetKeyUp(KeyCode.Z):Input.GetKeyUp(KeyCode.Space)||Input.GetKeyUp(KeyCode.J)||Input.GetKeyUp(KeyCode.Z)||Input.GetKeyDown(KeyCode.K)||Input.GetKeyDown(KeyCode.X);
        p.cooldown-=dt; p.invul-=dt; p.sinceHit+=dt; p.pulse-=dt;
        if(p.sinceHit>(module==0?1.8f:3f)) {
            p.shieldFraction+=dt*(module==0?32:20);
            int restored=Mathf.FloorToInt(p.shieldFraction);
            p.shield=Mathf.Min(100,p.shield+restored); p.shieldFraction-=restored;
        }
        if(fire) {
            p.charge=Mathf.Min(1,p.charge+dt*(module==2 ? .52f : .38f));
            if(p.cooldown<=0) { Fire(p,false); p.cooldown=.16f; }
        }
        if(release && p.charge>.48f) Fire(p,true);
        if(!fire) p.charge=0;
        bool bomb=two?Input.GetKeyDown(KeyCode.C):Input.GetKeyDown(KeyCode.L)||Input.GetKeyDown(KeyCode.LeftShift)||(players==1 && Input.GetKeyDown(KeyCode.C));
        if(bomb && p.emp>0) {
            p.emp--; flash=.32f; Sfx(2);
            shots.RemoveAll(s=>s.hostile);
            foreach(var e in enemies) e.hp-=e.boss?75:110;
            for(int i=0;i<pickups.Count;i++) pickups[i].pos=Vector2.MoveTowards(pickups[i].pos,p.pos,90);
        }
    }
    void Fire(Pilot p,bool charged) {
        int count=charged?Mathf.Min(12,p.level+4):p.level;
        for(int i=0;i<count;i++) {
            float angle=(i-(count-1)*.5f)*(p.color==0 ? .095f : .045f);
            Vector2 dir=new Vector2(Mathf.Cos(angle),Mathf.Sin(angle));
            shots.Add(new Shot { pos=p.pos+new Vector2(25,0),vel=dir*(charged?600:540),life=2,
                radius=charged?6:3,damage=charged?32: p.color==1?9:6,color=p.color,piercing=charged||p.color==1 });
        }
        Sfx(charged?3:0);
    }
    void SpawnEnemy(int type,float y,float offset=0) {
        int hp=type==6?165:20+type*6;
        Vector2 pos=new Vector2(W+45+offset,y);
        enemies.Add(new Enemy { pos=pos,origin=pos,type=type,hp=hp,maxHp=hp,fire=1+type*.12f,shield=type==5||type==6 });
    }
    void UpdateEnemies(float dt) {
        for(int i=enemies.Count-1;i>=0;i--) {
            var e=enemies[i];
            if(e.hp<=0) {
                Burst(e.pos, e.boss?65:13, 0); Sfx(1);
                score+=e.boss?10000:e.type==6?1200:200; kills++;
                if(e.boss) { enemies.RemoveAt(i); screen=Screen.Clear; Sfx(3); return; }
                if(e.type==6) pickups.Add(new Pickup {pos=e.pos,color=3});
                else if(e.type==0||e.type==3) pickups.Add(new Pickup {pos=e.pos,color=(wave+i)%3});
                enemies.RemoveAt(i); continue;
            }
            e.age+=dt; e.fire-=dt;
            if(e.boss) {
                e.pos.x=Mathf.MoveTowards(e.pos.x,780,95*dt);
                e.pos.y=280+Mathf.Sin(e.age*1.15f)*130;
            } else {
                e.pos.x-=(e.type==1?125:e.type==6?45:75+e.type*5)*dt;
                e.pos.y=e.origin.y+Mathf.Sin(e.age*(1.5f+e.type*.25f))* (e.type==6?15:33);
            }
            if(e.pos.x < -80) { enemies.RemoveAt(i); continue; }
            if(e.fire<=0 && e.pos.x<W+10) {
                Pilot target=null; float best=float.MaxValue;
                foreach(var p in pilots) if(p.hp>0 && Vector2.Distance(p.pos,e.pos)<best) {target=p;best=Vector2.Distance(p.pos,e.pos);}
                Vector2 dir=target==null?Vector2.left:(target.pos-e.pos).normalized;
                int count=e.boss?(e.hp<e.maxHp/2?7:5): e.type==3?5:e.type==2?3:1;
                for(int j=0;j<count;j++) {
                    float a=(j-(count-1)*.5f)*.22f;
                    Vector2 v=new Vector2(dir.x*Mathf.Cos(a)-dir.y*Mathf.Sin(a),dir.x*Mathf.Sin(a)+dir.y*Mathf.Cos(a));
                    shots.Add(new Shot {pos=e.pos,vel=v*(e.boss?175:150),life=7,radius=e.boss?5:4,hostile=true,damage=12,color=0});
                }
                e.fire=e.boss?(e.hp<e.maxHp/2 ? .68f : 1.15f):1.6f+e.type*.13f;
            }
            foreach(var p in pilots) if(p.hp>0 && Vector2.Distance(p.pos,e.pos)<(e.boss?62:27)) Hit(p,18);
        }
    }
    void UpdateShots(float dt) {
        for(int i=shots.Count-1;i>=0;i--) {
            Shot s=shots[i];
            if(!s.hostile && s.color==2) {
                Enemy nearest=null; float distance=230;
                foreach(var e in enemies) {
                    float d=Vector2.Distance(e.pos,s.pos);
                    if(e.hp>0 && e.pos.x>s.pos.x-20 && d<distance) {nearest=e; distance=d;}
                }
                if(nearest!=null) s.vel=Vector2.Lerp(s.vel,(nearest.pos-s.pos).normalized*s.vel.magnitude,dt*4);
            }
            s.pos+=s.vel*dt; s.life-=dt;
            bool remove=s.life<=0||s.pos.x < -30||s.pos.x>W+40||s.pos.y<Top-30||s.pos.y>H+20;
            if(!remove && s.hostile) {
                foreach(var p in pilots) if(p.hp>0 && Vector2.Distance(p.pos,s.pos)<s.radius+10) { Hit(p,s.damage); remove=true; break; }
            } else if(!remove) {
                foreach(var e in enemies) if(e.hp>0 && !s.hit.Contains(e) && Vector2.Distance(e.pos,s.pos)<(e.boss?64:e.type==6?32:22)+s.radius) {
                    bool blocked=e.shield && s.color!=1 && !s.piercing;
                    if(!blocked) e.hp-=s.damage;
                    Burst(s.pos,3,s.color); s.hit.Add(e);
                    if(!s.piercing || blocked) { remove=true; break; }
                }
            }
            if(remove) shots.RemoveAt(i);
        }
    }
    void Hit(Pilot p,int damage) {
        if(p.invul>0) return;
        int absorb=Mathf.Min(p.shield,damage); p.shield-=absorb; p.hp=Mathf.Max(0,p.hp-(damage-absorb));
        p.invul=.75f; p.sinceHit=0; flash=.09f; Sfx(2); Burst(p.pos,12,0);
    }
    void UpdatePickups(float dt) {
        for(int i=pickups.Count-1;i>=0;i--) {
            Pickup q=pickups[i]; q.age+=dt; q.shiftDelay-=dt; q.pos.x-=45*dt; q.pos.y+=Mathf.Sin(q.age*4)*22*dt;
            bool done=false;
            foreach(var p in pilots) if(p.hp>0) {
                float d=Vector2.Distance(p.pos,q.pos);
                if(d<(module==1?110:46)) q.pos=Vector2.MoveTowards(q.pos,p.pos,180*dt);
                if(d<25) {
                    if(q.color==3) p.hp=Mathf.Min(100,p.hp+35);
                    else { if(p.color==q.color) p.level=Mathf.Min(8,p.level+1); else {p.color=q.color;p.level=1;} maxLevel=Mathf.Max(maxLevel,p.level); }
                    Sfx(3); done=true; break;
                }
            }
            if(done||q.pos.x< -30) { pickups.RemoveAt(i); continue; }
            if(q.color!=3 && q.shiftDelay<=0) foreach(var s in shots) if(!s.hostile && Vector2.Distance(s.pos,q.pos)<18) {
                q.color=(q.color+1)%3; q.shiftDelay=.22f; q.pos.y=Mathf.Max(Top+15,q.pos.y-20); switches++; Sfx(0); break;
            }
        }
    }
    void Burst(Vector2 pos,int n,int color) {
        for(int j=0;j<n;j++) {
            Vector2 v=Random.insideUnitCircle*125;
            float life=Random.Range(.15f,.6f);
            sparks.Add(new Spark {pos=pos,vel=v,life=life,max=life,color=color});
        }
    }
    void Box(float x,float y,float w,float h,Color c) {
        Color old=GUI.color; GUI.color=c; GUI.DrawTexture(new Rect(x,y,w,h),white); GUI.color=old;
    }
    void Sprite(int id,float x,float y,float w,float h,Color tint) {
        Color old=GUI.color; GUI.color=tint;
        GUI.DrawTexture(new Rect(x-w/2,y-h/2,w,h),art[id],ScaleMode.StretchToFill,true);
        GUI.color=old;
    }
    void InitStyles() {
        if(title!=null) return;
        title=new GUIStyle(GUI.skin.label) {fontSize=38,fontStyle=FontStyle.Bold};
        title.normal.textColor=pale;
        label=new GUIStyle(GUI.skin.label) {fontSize=16,fontStyle=FontStyle.Bold};
        label.normal.textColor=pale;
        small=new GUIStyle(GUI.skin.label) {fontSize=12,wordWrap=true};
        small.normal.textColor=new Color(.70f,.82f,.84f);
        center=new GUIStyle(label) {alignment=TextAnchor.MiddleCenter};
        button=new GUIStyle(GUIStyle.none) {fontSize=15,fontStyle=FontStyle.Bold,alignment=TextAnchor.MiddleCenter};
        button.normal.textColor=pale; button.hover.textColor=Color.white; button.active.textColor=gold;
    }
    void Text(string s,float x,float y,float w,float h,GUIStyle style) { GUI.Label(new Rect(x,y,w,h),s,style); }
    bool Btn(string s,float x,float y,float w,float h,bool selected=false) {
        bool hover=new Rect(x,y,w,h).Contains(Event.current.mousePosition);
        Box(x,y,w,h,selected?new Color(.12f,.42f,.45f):hover?new Color(.18f,.32f,.40f):new Color(.09f,.19f,.27f));
        Box(x,y+h-2,w,2,selected?gold:new Color(.23f,.43f,.49f));
        return GUI.Button(new Rect(x,y,w,h),s,button);
    }
    void Background() {
        for(int i=0;i<45;i++) {
            float t=i/44f;
            Box(0,i*12,W,13,Color.Lerp(new Color(.055f,.11f,.22f),new Color(.32f,.65f,.69f),t));
        }
        foreach(var st in stars) {
            float x=(st.x-menuTime*st.z*2)%W; if(x<0)x+=W;
            Box(x,st.y,st.z,st.z,new Color(.75f,.92f,.90f,.42f));
        }
        // Distant wind islands and drifting cloud banks.
        for(int i=0;i<5;i++) {
            float x=(i*250-menuTime*9)%1250; if(x< -100)x+=1250;
            Sprite(7,x,330+(i%2)*55,170,95,new Color(.65f,.81f,.85f,.8f));
        }
        for(int i=0;i<18;i++) {
            float x=(i*91-menuTime*(12+i%3*5))%1150; if(x< -100)x+=1150;
            float y=380+(i*31)%145;
            Box(x,y,75+i%4*13,3,new Color(.72f,.90f,.88f,.26f));
            Box(x+13,y-3,43,3,new Color(.72f,.90f,.88f,.22f));
        }
    }
    void OnGUI() {
        InitStyles();
        Matrix4x4 old=GUI.matrix;
        GUI.matrix=Matrix4x4.Scale(new Vector3(UnityEngine.Screen.width/W,UnityEngine.Screen.height/H,1));
        Background();
        if(screen==Screen.Menu) DrawMenu();
        else if(screen==Screen.Gallery) DrawGallery();
        else {
            DrawFlight();
            if(screen!=Screen.Flight) DrawOverlay();
        }
        GUI.matrix=old;
    }
    void DrawMenu() {
        Box(0,0,470,H,new Color(.035f,.08f,.14f,.94f));
        Box(30,28,32,3,gold);
        Text("CLOUD FLIGHT  /  ARCADE 01",30,38,420,22,small);
        Text("STAR PULSE",28,68,430,58,title);
        Text("SKYLINE EXPEDITION",30,124,410,24,label);
        Text("01  /  SELECT CREW",30,165,400,24,small);
        if(Btn("SOLO  /  1P",30,192,192,40,players==1)) players=1;
        if(Btn("CO-OP  /  2P",231,192,192,40,players==2)) players=2;
        Text("02  /  FLIGHT MODULE",30,250,400,24,small);
        for(int i=0;i<3;i++) if(Btn(modules[i],30,279+i*38,393,33,module==i)) module=i;
        string desc=module==0?"Faster shield recovery after damage.":module==1?"Wider pickup attraction radius.":"Start at weapon level 2; charge faster.";
        Text(desc,30,396,400,28,small);
        if(Btn("LAUNCH  > ",30,434,245,48,true)) StartFlight();
        if(Btn("ATLAS",285,434,138,48)) {galleryReturn=screen;screen=Screen.Gallery;}
        if(Btn(sound?"SOUND ON":"SOUND OFF",30,496,132,29)) sound=!sound;
        Text("WASD / ARROWS  -  MOVE     SPACE  -  FIRE",173,497,280,30,small);
        Sprite(0,705,220,360,240,Color.white);
        Box(500,360,410,1,gold);
        Text("FENNEC  /  SCOUT FRAME",500,369,405,25,label);
        Text("Fly the cloud corridor. Collect crystals to evolve your weapon. Hold fire to charge, release to strike.",500,399,405,65,small);
        Text("STAR PULSE   /   FLIGHT DIVISION",500,493,400,24,small);
    }
    static readonly string[] atlasNames={"Scout frame","Copper wing","Glider","Bomb carrier","Prism fighter","Shield guard","Heavy carrier","Floating citadel","Core crystal","Repair kit"};
    static readonly int[] atlasIds={0,11,12,13,14,15,10,7,8,9};
    void DrawGallery() {
        Box(18,15,924,510,new Color(.035f,.08f,.14f,.96f));
        Text("FLIGHT ATLAS",40,28,500,45,title);
        for(int i=0;i<atlasIds.Length;i++) {
            int x=40+(i%5)*177,y=90+(i/5)*180;
            Box(x,y,165,165,new Color(.09f,.19f,.27f));
            Sprite(atlasIds[i],x+82,y+62,130,90,Color.white);
            Text(atlasNames[i],x+9,y+116,150,36,small);
        }
        if(Btn("BACK",40,468,130,36)) screen=galleryReturn;
    }
    void DrawFlight() {
        foreach(var e in enemies) {
            int id=e.boss?7:10+e.type%6;
            float size=e.boss?220:e.type==6?95:60;
            Sprite(id,e.pos.x,e.pos.y,size,size*.72f,e.shield||e.boss?new Color(.86f,.94f,1):Color.white);
            if(e.boss||e.type==6) {
                Box(e.pos.x-size/3,e.pos.y+size*.35f,size*2/3,4,ink);
                Box(e.pos.x-size/3,e.pos.y+size*.35f,size*2/3*Mathf.Clamp01((float)e.hp/e.maxHp),4,gold);
            }
        }
        foreach(var q in pickups) Sprite(q.color==3?9:8,q.pos.x,q.pos.y,43,38,q.color==3?Color.white:hues[q.color]);
        foreach(var s in shots) {
            Color c=s.hostile?new Color(1,.38f,.22f):hues[s.color];
            Box(s.pos.x-s.radius,s.pos.y-s.radius,s.radius*2,s.radius*2,c);
            if(!s.hostile) Box(s.pos.x-12,s.pos.y-1,10,2,c);
        }
        foreach(var p in pilots) if(p.hp>0) {
            if(p.invul>0 && ((int)(p.invul*15)%2==0)) continue;
            Sprite(0,p.pos.x,p.pos.y,72,54,Color.white);
            if(p.charge>.48f) Box(p.pos.x-18,p.pos.y+24,36*p.charge,3,gold);
        }
        foreach(var s in sparks) Box(s.pos.x,s.pos.y,4,4,new Color(1,.75f,.3f,s.life/s.max));
        Box(0,0,W,Top,ink); Box(0,Top-2,W,2,gold);
        var p1=pilots[0];
        Text("STAR PULSE",15,8,155,25,label);
        Text("SCORE  "+score.ToString("D7"),165,9,185,23,label);
        Text("SHIELD "+p1.shield+"   HP "+p1.hp,355,8,200,25,small);
        Box(356,35,150,6,new Color(.12f,.23f,.31f));
        Box(356,35,150*p1.shield/100f,6,hues[1]);
        Text(weapons[p1.color]+"  LV."+p1.level,540,8,180,23,label);
        Text("EMP  "+p1.emp,722,8,85,25,small);
        if(Btn("PAUSE",829,10,115,35)) screen=Screen.Pause;
        Box(0,512,W,28,ink);
        float progress=Mathf.Clamp01(elapsed/105);
        Box(0,512,W*progress,2,gold);
        Text("CORRIDOR  "+Mathf.RoundToInt(progress*100)+"%     |     HOLD FIRE TO CHARGE     |     L / SHIFT : EMP",15,517,770,20,small);
        if(players==2) Text("2P HP "+pilots[1].hp,813,517,135,20,small);
        if(flash>0) Box(0,Top,W,Bottom-Top,new Color(.65f,.9f,1,flash*.45f));
    }
    void DrawOverlay() {
        Box(0,0,W,H,new Color(.02f,.05f,.10f,.76f));
        Box(270,105,420,330,ink); Box(270,105,420,3,gold);
        string heading=screen==Screen.Pause?"FLIGHT PAUSED":screen==Screen.Clear?"MISSION CLEAR":"FLIGHT LOST";
        Text(heading,300,130,360,55,title);
        if(screen==Screen.Pause) {
            Text("P / ESC to resume flight.",300,192,350,30,small);
            if(Btn("RESUME",300,245,360,45,true)) screen=Screen.Flight;
        } else {
            Text("SCORE  "+score+"    /    MAX LV. "+maxLevel,300,192,350,30,label);
            Text("Enemies "+kills+"     Crystal shifts "+switches,300,222,350,24,small);
            if(Btn("RETRY",300,255,360,45,true)) StartFlight();
        }
        if(Btn("RETURN TO HANGAR",300,310,360,42)) screen=Screen.Menu;
    }
}
