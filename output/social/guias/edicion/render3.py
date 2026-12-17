from functools import lru_cache
from math import atan2, cos, pi, sin, sqrt

import moderngl as gl
import numpy as np
from PIL import Image

ctx = gl.create_standalone_context(require=330)
W = 1080
H = 1920
SS = 1.33
R = int(W * SS)
# y-up, ortho, one scene unit is 180px
prog = ctx.program(
    vertex_shader="""#version 330
uniform mat4 M;
in vec3 pos;in vec3 nor;
out vec3 N; out vec3 P; out vec3 localPos;
void main(){localPos=pos; P=(M*vec4(pos,1)).xyz;N=normalize(transpose(inverse(mat3(M)))*nor);
 gl_Position=vec4(P.xy/3.,-P.z/10.,1.); }
""",
    fragment_shader="""#version 330
in vec3 N; in vec3 P; in vec3 localPos;uniform vec3 color;uniform float gloss;
out vec4 result;
float pool(vec2 center,vec2 fall){vec2 a=(localPos.xz-center)/fall;return exp(-dot(a,a));}
void main(){
 vec3 n=normalize(N);vec3 light=normalize(vec3(-.54,.84,.48));
 float key=dot(n,light);float spec=pow(max(dot(n,normalize(light+vec3(0,0,1))),0.),20.);
 float rim=pow(1.-max(n.z,0.),3.);
 float fill=max(dot(n,normalize(vec3(.9,.5,-.6))),0.);
 vec3 base=color*(.765+.11*n.y+.215*max(key,0.)+.115*fill+.045*n.z);
 base+=vec3(1.,.98,.92)*spec*(.073+max(0.,gloss)*.32);
 if(gloss<0.){
   base*=1.-.265*pool(vec2(-.88,.26),vec2(.94,.54))-.22*pool(vec2(1.02,.09),vec2(.93,.62))-.15*pool(vec2(-1.85,-.38),vec2(.33,.34));
   base*=1.-.15*pool(vec2(-1.15,.43),vec2(.255,.31))-.15*pool(vec2(-.56,.32),vec2(.255,.31));
 }
 base+=rim*(.052+.11*fill)*vec3(.89,.95,1.);
 base+=.030*(1.-max(key,0.))*vec3(.52,.68,1.);
 result=vec4(base,1.);
}
""",
)
post = ctx.program(
    vertex_shader="""#version 330
in vec2 p;out vec2 uv;
void main(){uv=.5+p*.5;gl_Position=vec4(p,0,1);}""",
    fragment_shader="""#version 330
in vec2 uv;uniform sampler2D tex;uniform sampler2D dep;uniform sampler2D back;
out vec4 result;
float depth(vec2 q) {return .5-texture(dep,q).r;}
vec3 sampleHero(vec2 q,vec3 bg){
 vec4 col=texture(tex,q);
 if(col.a<0.005) return bg;
 float h=depth(q);
 float gradX=(depth(q+vec2(.0008,0))-depth(q-vec2(.0008,0)))*.5;
 float gradY=(depth(q+vec2(0,.0008))-depth(q-vec2(0,.0008)))*.5;
 float ao=0.;
 for(int i=0;i<22;i++){
    float f=float(i)+.5;
    vec2 v=vec2(cos(f*2.39996),sin(f*2.39996));
    float rad=.0013+.045*(f/22.)*(f/22.);
    float dif=depth(q+rad*v)-h;
    float slope=clamp(dot(vec2(gradX,gradY),v)/.0008,-.72,.72);
    ao+=smoothstep(.00016,.001+.48*rad,dif-rad*slope)*(1.-smoothstep(.015,.076,dif));
 }
 return mix(bg,col.rgb/max(col.a,.001)*(1.-min(.42,ao*.036)),col.a);
}
void main(){
 vec3 bg=texture(back,vec2(uv.x,1.-uv.y)).rgb;
 vec2 q=vec2(uv.x,(uv.y-.528)*1.7777778+.5);
 vec3 res=bg;
 if(q.y>0. && q.y<1.) {
    vec2 r=(q-vec2(.51,.237))/vec2(.36,.050);
    bg*=1.-.17*exp(-1.18*dot(r,r));
    vec2 a=vec2(.000238,0);
    res=sampleHero(q,bg);
    if(texture(tex,q).a<.999){
      vec4 c=texture(tex,q+a.xy)+texture(tex,q-a.xy)+texture(tex,q+a.yx)+texture(tex,q-a.yx);
      res=mix(res,c.rgb*.25+bg*(1.-c.a*.25),.36);
    }
 }
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
 result=vec4(res+.009*grain,1.);
}""",
)
cl = ctx.texture((R, R), 4)
dep = ctx.depth_texture((R, R))
dep.compare_func = ""
for tex in (dep, cl):
    tex.repeat_x = tex.repeat_y = False
dep.filter = (gl.NEAREST, gl.NEAREST)
fbo = ctx.framebuffer([cl], dep)
canvas = ctx.simple_framebuffer((W, H), components=3)
bg = ctx.texture((W, H), 3)
quad = ctx.simple_vertex_array(
    post, ctx.buffer(np.array([[-1, -1], [1, -1], [-1, 1], [1, 1]], "f").tobytes()), "p"
)
for i, k in enumerate(["tex", "dep", "back"]):
    post[k] = i


def T(x=0, y=0, z=0):
    return np.array([[1, 0, 0, x], [0, 1, 0, y], [0, 0, 1, z], [0, 0, 0, 1]], "f")


def S(x, y=None, z=None):
    return np.diag(np.array([x, y if y != None else x, z if z != None else x, 1], "f"))


def Y(a):
    return np.array(
        [[cos(a), 0, sin(a), 0], [0, 1, 0, 0], [-sin(a), 0, cos(a), 0], [0, 0, 0, 1]],
        "f",
    )


def X(a):
    return np.array(
        [[1, 0, 0, 0], [0, cos(a), -sin(a), 0], [0, sin(a), cos(a), 0], [0, 0, 0, 1]],
        "f",
    )


def Z(a):
    return np.array(
        [[cos(a), -sin(a), 0, 0], [sin(a), cos(a), 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]],
        "f",
    )


@lru_cache(None)
def mesh(key):
    typ, *args = key
    if typ == "torus":
        r, w, span = args
        a, b = np.meshgrid(np.linspace(0, span, 54), np.linspace(0, 2 * pi, 15))
        n = np.stack((np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)), 2)
        v = n * w + np.stack((r * np.cos(a), r * np.sin(a), 0 * b), 2)
    else:
        # duplicated grid samples at the equator and meridians give the flat faces between fillets
        if typ == "box":
            dx, dy, dz, r = args
            lat = np.r_[np.linspace(-pi / 2, 0, 7), np.linspace(0, pi / 2, 7)]
            lng = np.concatenate(
                [np.linspace(i * pi / 2, (i + 1) * pi / 2, 7) for i in range(4)]
            )
        elif typ == "disk":
            dx, dy, dz, r = args
            lat = np.r_[np.linspace(-pi / 2, 0, 9), np.linspace(0, pi / 2, 9)]
            lng = np.linspace(0, 2 * pi, 81)
        else:
            lat = np.linspace(-pi / 2, pi / 2, 28)
            lng = np.linspace(0, 2 * pi, 45)
        a, b = np.meshgrid(lng, lat)
        n = np.stack((np.cos(b) * np.cos(a), np.sin(b), np.cos(b) * np.sin(a)), 2)
        v = n.copy()
        if typ == "box" or typ == "disk":
            sy = np.where(np.arange(len(lat))[:, None] < len(lat) / 2, -1.0, 1.0)
            q = np.arange(len(lng)) // 7
            xx = (
                np.cos(a) if typ == "disk" else np.where((q == 1) | (q == 2), -1.0, 1.0)
            )
            zz = np.sin(a) if typ == "disk" else np.where(q >= 2, -1.0, 1.0)
            v *= r
            v[:, :, 0] += xx * (dx / 2 - r)
            v[:, :, 1] += sy * (dy / 2 - r)
            v[:, :, 2] += zz * (dz / 2 - r)
    if typ == "disk":
        v = np.concatenate([v[0:1], v, v[-1:]], axis=0)
        n = np.concatenate([n[0:1], n, n[-1:]], axis=0)
        v[0, :, 0] = v[0, :, 2] = v[-1, :, 0] = v[-1, :, 2] = 0
    if typ == "box":
        v = np.concatenate([v, v[:, 0:1]], axis=1)
        n = np.concatenate([n, n[:, 0:1]], axis=1)
    s, w = v.shape[:2]
    idx = np.arange((s - 1) * w).reshape(-1, w)[:, :-1].ravel()[:, None] + np.array(
        [[0, 1, w, w, w + 1, 1]]
    )
    return ctx.simple_vertex_array(
        prog,
        ctx.buffer(np.concatenate([v, n], 2).astype("f").tobytes()),
        "pos",
        "nor",
        index_buffer=ctx.buffer(idx.astype("u4").tobytes()),
    )


@lru_cache(None)
def rgb(c):
    return tuple(int(c[i : i + 2], 16) / 255 for i in (0, 2, 4))


def draw(m, c, key, g=0):
    prog["M"].write(m.T.astype("f").tobytes())
    prog["color"] = rgb(c)
    prog["gloss"] = g
    mesh(key).render()


def ell(m, c, x, y, z, rx, ry=None, rz=None, g=0):
    draw(m @ T(x, y, z) @ S(rx, ry, rz), c, ("ball",), g)


def box(m, c, x, y, z, dx, dy, dz, r=0.07, g=0):
    draw(m @ T(x, y, z), c, ("box", dx, dy, dz, min(dx / 2, dy / 2, dz / 2, r)), g)


def disk(m, c, x, y, z, r, h, b=0.035, g=0):
    draw(m @ T(x, y, z), c, ("disk", 2 * r, h, 2 * r, min(r, h / 2, b)), g)


def coin(m, c, x, y, z, r, h, b=0.035):
    disk(m @ T(x, y, z) @ X(pi / 2), c, 0, 0, 0, r, h, b)


def ring(m, c, x, y, z, r, w, span=pi * 2):
    draw(m @ T(x, y, z), c, ("torus", r, w, span))


def line(m, c, p, q, r):
    x, y, z = p
    u, v, w = q
    d = np.array([u - x, v - y, w - z])
    L = np.linalg.norm(d)
    if L < 0.001:
        return
    a = atan2(d[0], d[2])
    b = atan2(sqrt(d[0] ** 2 + d[2] ** 2), d[1])
    disk(m @ T(*((np.array(p) + q) / 2)) @ Y(a) @ X(b), c, 0, 0, 0, r, L + 2 * r, r)


def start():
    fbo.use()
    ctx.enable(gl.DEPTH_TEST)
    fbo.clear(0, 0, 0, 0, depth=1.0)


def finish():
    canvas.use()
    ctx.disable(gl.DEPTH_TEST)
    cl.use(0)
    dep.use(1)
    bg.use(2)
    quad.render(gl.TRIANGLE_STRIP)
    return canvas.read(components=3, alignment=1)


def back(img):
    bg.write(img.convert("RGB").tobytes())


def picture(raw):
    return Image.frombytes("RGB", (W, H), raw).transpose(
        Image.Transpose.FLIP_TOP_BOTTOM
    )
