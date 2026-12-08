"""موديول turtle بسيط بيرسم على canvas في صفحة النتيجة.

Pyodide شايل turtle من التوزيعة لأنها محتاجة شاشة رسومية. الموديول ده بيعرّف نفس الواجهة
اللي المبتدئ بيكتبها (forward/right/color/circle/fill...) وبيحوّلها لرسم على canvas
عن طريق window.__turtleSurface اللي الواجهة بتوفّرها.
"""

import math
import sys
import types

from js import window


def _css(c):
    """لون turtle بأي صيغة: اسم، hex، أو (r,g,b) سواء من 0 لـ1 أو من 0 لـ255."""
    if isinstance(c, (list, tuple)):
        if len(c) >= 3:
            v = [float(x) for x in list(c)[:3]]
            if max(v) > 1.0:
                v = [x / 255.0 for x in v]
            v = [max(0.0, min(1.0, x)) for x in v]
            return 'rgb(%d,%d,%d)' % (round(v[0] * 255), round(v[1] * 255), round(v[2] * 255))
        if len(c) == 2:
            return _css(c[0])
    return str(c)

_mod = types.ModuleType('turtle')


def _surface():
    return window.__turtleSurface()


class Turtle:
    def __init__(self, *a, **k):
        s = _surface()
        self.cv = s.canvas
        self.g = s.ctx
        self.x = 0.0
        self.y = 0.0
        self.h = 90.0
        self.pen = True
        self.w = 2.0
        self.PALETTE = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7be', '#007aff', '#5856d6', '#af52de', '#ff2d55', '#ffffff']
        self.pi = 0
        self.col = self.PALETTE[0]
        self.fill = self.PALETTE[0]
        # لو المستخدم كتب color/pencolor بنوقف التدوير خالص ونمشي على اختياره.
        self.user_col = False
        self.fill = '#f59e0b'
        self.filling = False
        self.pts = []
        self._apply()

    def _next_color(self):
        if self.user_col:
            return
        self.pi = (self.pi + 1) % len(self.PALETTE)
        self.col = self.PALETTE[self.pi]
        self.fill = self.col
        self._apply()

    def _apply(self):
        self.g.lineWidth = self.w
        self.g.strokeStyle = _css(self.col)
        self.g.lineCap = 'round'
        self.g.lineJoin = 'round'

    def _px(self):
        return (self.cv.width / 2.0 + self.x, self.cv.height / 2.0 - self.y)

    def _draw_to(self, nx, ny):
        p0 = self._px()
        if self.pen:
            self.g.beginPath()
            self.g.moveTo(p0[0], p0[1])
        self.x = nx
        self.y = ny
        p1 = self._px()
        if self.pen:
            self.g.lineTo(p1[0], p1[1])
            self.g.stroke()
        if self.filling:
            self.pts.append(p1)

    def forward(self, d):
        r = math.radians(self.h)
        self._draw_to(self.x + float(d) * math.cos(r), self.y + float(d) * math.sin(r))

    fd = forward

    def backward(self, d):
        self.forward(-float(d))

    bk = backward
    back = backward

    def right(self, a):
        self.h -= float(a)

    rt = right

    def left(self, a):
        self.h += float(a)

    lt = left

    def goto(self, x, y=None, *a):
        if y is None:
            x, y = x[0], x[1]
        self._draw_to(float(x), float(y))

    setpos = goto
    setposition = goto

    def setheading(self, a):
        self.h = float(a)

    seth = setheading

    def heading(self):
        return self.h

    def position(self):
        return (self.x, self.y)

    pos = position

    def xcor(self):
        return self.x

    def ycor(self):
        return self.y

    def penup(self):
        self.pen = False

    pu = penup
    up = penup

    def pendown(self):
        # قلم جديد بعد رفعة = لون جديد، مش كل خط بيفتح لون تاني (عشان الرسمة ما تبقاش مندية).
        if not self.pen:
            self._next_color()
        self.pen = True

    pd = pendown
    down = pendown

    def isdown(self):
        return self.pen

    def width(self, w=None):
        if w is None:
            return self.w
        self.w = float(w)
        self._apply()

    pensize = width

    def color(self, c=None, *a):
        if c is None:
            return self.col
        self.user_col = True
        if a:
            # color(r, g, b) بأرقام، أو color(pen, fill) بلونين
            nums = (c,) + a
            if len(nums) == 3 and all(isinstance(x, (int, float)) for x in nums):
                self.col = _css(nums)
                self.fill = self.col
            else:
                self.col = c
                self.fill = a[0]
        elif isinstance(c, (list, tuple)):
            if len(c) == 3:
                self.col = _css(c)
                self.fill = self.col
            elif len(c) == 2:
                self.col = c[0]
                self.fill = c[1]
            else:
                self.col = c
                self.fill = c
        else:
            self.col = c
            self.fill = c
        self._apply()

    pencolor = color

    def fillcolor(self, c=None):
        if c is None:
            return self.fill
        self.fill = c

    def begin_fill(self):
        self.filling = True
        self.pts = [self._px()]

    def end_fill(self):
        if not self.filling:
            return
        self.filling = False
        pts = self.pts
        self.pts = []
        if len(pts) < 3:
            return
        self.g.beginPath()
        self.g.moveTo(pts[0][0], pts[0][1])
        for p in pts[1:]:
            self.g.lineTo(p[0], p[1])
        self.g.closePath()
        self.g.fillStyle = _css(self.fill)
        self.g.fill()

    def circle(self, r, steps=None):
        self._next_color()
        r = float(r)
        n = int(steps) if steps else max(36, int(abs(r) * 1.2))
        step = 360.0 / n
        side = 2.0 * abs(r) * math.sin(math.pi / n)
        for _ in range(n):
            self.forward(side)
            self.left(step)

    def dot(self, size=4, *a):
        p = self._px()
        self.g.beginPath()
        self.g.arc(p[0], p[1], float(size) / 2.0, 0, 2 * math.pi)
        self.g.fillStyle = _css(a[0]) if a else _css(self.col)
        self.g.fill()

    def write(self, txt, *a, **k):
        p = self._px()
        self.g.fillStyle = _css(self.col)
        self.g.font = '14px system-ui, sans-serif'
        self.g.fillText(str(txt), p[0], p[1])

    def clear(self):
        self.g.clearRect(0, 0, self.cv.width, self.cv.height)
        self.x = 0.0
        self.y = 0.0
        self.h = 90.0
        self.pts = []
        self.filling = False

    reset = clear

    def speed(self, *a):
        pass

    def hideturtle(self):
        pass

    def showturtle(self):
        pass

    def done(self):
        pass

    def mainloop(self):
        pass


    def setx(self, x):
        self.goto(float(x), self.y)

    def sety(self, y):
        self.goto(self.x, float(y))

    def towards(self, x, y=None):
        if y is None:
            x, y = x[0], x[1]
        return math.degrees(math.atan2(float(y) - self.y, float(x) - self.x)) % 360.0

    def distance(self, x, y=None):
        if y is None:
            x, y = x[0], x[1]
        return math.hypot(float(x) - self.x, float(y) - self.y)

    def stamp(self, *a, **k):
        self.dot(10)
        return 0

    def shape(self, *a, **k):
        pass

    def shapesize(self, *a, **k):
        pass

    def undo(self):
        pass

    def window_width(self):
        return self.cv.width

    def window_height(self):
        return self.cv.height

    def exitonclick(self):
        pass


    def bgcolor(self, c=None):
        if c is None:
            return self.cv.style.background
        self.cv.style.background = _css(c)
        self.g.clearRect(0, 0, self.cv.width, self.cv.height)


class Screen:
    def __init__(self, *a, **k):
        pass

    def setup(self, *a, **k):
        pass

    def bgcolor(self, *a, **k):
        pass

    def title(self, *a, **k):
        pass

    def tracer(self, *a, **k):
        pass

    def update(self):
        pass

    def mainloop(self):
        pass

    def bye(self):
        pass

    def exitonclick(self):
        pass

    def colormode(self, *a, **k):
        pass


_t = Turtle()


def forward(d):
    _t.forward(d)


fd = forward


def backward(d):
    _t.backward(d)


bk = backward


def right(a):
    _t.right(a)


rt = right


def left(a):
    _t.left(a)


lt = left


def goto(x, y=None):
    _t.goto(x, y)


setpos = goto
setposition = goto


def setheading(a):
    _t.setheading(a)


seth = setheading


def heading():
    return _t.heading()


def position():
    return _t.position()


pos = position


def penup():
    _t.penup()


pu = penup


def pendown():
    _t.pendown()


pd = pendown


def color(*a):
    _t.color(*a)


pencolor = color


def fillcolor(c=None):
    _t.fillcolor(c)


def begin_fill():
    _t.begin_fill()


def end_fill():
    _t.end_fill()


def circle(r, steps=None):
    _t.circle(r, steps)


def width(w=None):
    _t.width(w)


pensize = width


def speed(*a):
    pass


def clear():
    _t.clear()


reset = clear


def dot(*a, **k):
    _t.dot(*a, **k)


def write(*a, **k):
    _t.write(*a, **k)


def done():
    pass


mainloop = done


def _noop(*a, **k):
    pass


def bgcolor(c=None):
    _t.bgcolor(c)


title = _noop
tracer = _noop
update = _noop


def hideturtle():
    pass


def showturtle():
    pass


def setx(x):
    _t.setx(x)


def sety(y):
    _t.sety(y)


def towards(x, y=None):
    return _t.towards(x, y)


def isdown():
    return _t.isdown()


def distance(x, y=None):
    return _t.distance(x, y)


def stamp():
    return _t.stamp()


def shape(*a, **k):
    pass


def shapesize(*a, **k):
    pass


def undo():
    pass


def bgpic(*a, **k):
    pass


def setup(*a, **k):
    pass


def window_width():
    return _t.window_width()


def window_height():
    return _t.window_height()


def exitonclick():
    pass


def numinput(*a, **k):
    # مفيش إدخال من المستخدم جوه صفحة النتيجة، فبيرجع None بهدوء بدل ما ينهار.
    return None


def textinput(*a, **k):
    return None


for _name, _val in list(locals().items()):
    if not _name.startswith('_'):
        setattr(_mod, _name, _val)

_mod.Turtle = Turtle
_mod.Screen = Screen
sys.modules['turtle'] = _mod
