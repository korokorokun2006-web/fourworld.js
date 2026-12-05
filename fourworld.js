/**
 * Fourworld.js v5.0.0 (Pure 4D Native WebGL - Standard 4D Game Engine)
 *
 * MIT License
 *
 * Copyright (c) 2026 Fourworld.js Contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

/**
 * Fourworld.js root namespace.
 * @namespace FW
 */
var FW = {
  VERSION: '5.0.0',
  EPSILON: 1e-6,
  _plugins: []
};

// ============================================================================
// 0. EVENT EMITTER & PLUGIN ARCHITECTURE
// ============================================================================

/**
 * Lightweight EventEmitter for Scene4D, Entity4D, Renderer4D, and Game.
 * @class
 */
FW.EventEmitter = function EventEmitter() {
  this._listeners = Object.create(null);
};

/**
 * Registers an event listener.
 * @param {string} event
 * @param {Function} fn
 * @returns {FW.EventEmitter}
 */
FW.EventEmitter.prototype.on = function (event, fn) {
  if (typeof fn !== 'function') return this;
  if (!this._listeners) this._listeners = Object.create(null);
  var list = this._listeners[event];
  if (!list) {
    list = [];
    this._listeners[event] = list;
  }
  list.push(fn);
  return this;
};

/**
 * Registers a one-time event listener.
 * @param {string} event
 * @param {Function} fn
 * @returns {FW.EventEmitter}
 */
FW.EventEmitter.prototype.once = function (event, fn) {
  if (typeof fn !== 'function') return this;
  var self = this;
  var wrapper = function () {
    self.off(event, wrapper);
    fn.apply(self, arguments);
  };
  wrapper._original = fn;
  return this.on(event, wrapper);
};

/**
 * Removes a registered event listener. If fn is omitted, removes all listeners for the event.
 * @param {string} event
 * @param {Function} [fn]
 * @returns {FW.EventEmitter}
 */
FW.EventEmitter.prototype.off = function (event, fn) {
  if (!this._listeners) return this;
  if (!fn) {
    delete this._listeners[event];
    return this;
  }
  var list = this._listeners[event];
  if (!list) return this;
  for (var i = list.length - 1; i >= 0; i--) {
    if (list[i] === fn || list[i]._original === fn) {
      list.splice(i, 1);
    }
  }
  if (list.length === 0) delete this._listeners[event];
  return this;
};

/**
 * Emits an event to all registered listeners without allocating rest arrays in the hot path.
 * @param {string} event
 * @param {*} [a1]
 * @param {*} [a2]
 * @param {*} [a3]
 * @returns {FW.EventEmitter}
 */
FW.EventEmitter.prototype.emit = function (event, a1, a2, a3) {
  if (!this._listeners) return this;
  var list = this._listeners[event];
  if (!list || list.length === 0) return this;
  for (var i = 0; i < list.length; i++) {
    var fn = list[i];
    if (fn) fn.call(this, a1, a2, a3);
  }
  return this;
};

/**
 * Removes all event listeners from this emitter.
 * @returns {FW.EventEmitter}
 */
FW.EventEmitter.prototype.removeAllListeners = function () {
  this._listeners = Object.create(null);
  return this;
};

/**
 * Mixes EventEmitter methods onto a target constructor prototype.
 * @param {Function} Ctor
 */
FW.EventEmitter.mixin = function (Ctor) {
  var proto = Ctor.prototype;
  proto.on = FW.EventEmitter.prototype.on;
  proto.once = FW.EventEmitter.prototype.once;
  proto.off = FW.EventEmitter.prototype.off;
  proto.emit = FW.EventEmitter.prototype.emit;
  proto.removeAllListeners = FW.EventEmitter.prototype.removeAllListeners;
};

/**
 * Installs a third-party Fourworld.js plugin.
 * Plugins may be a function `plugin(FW, options)` or an object with `install(FW, options)`
 * and optional lifecycle hooks `onGameInit(game)`, `onSceneEnter(scene, game)`, `onUpdate(dt, game)`.
 * @param {Function|{name?:string, install:Function, onGameInit?:Function, onSceneEnter?:Function, onUpdate?:Function}} plugin
 * @param {Object} [options]
 * @returns {Object} FW root namespace
 */
FW.use = function (plugin, options) {
  if (!plugin) return FW;
  for (var i = 0; i < FW._plugins.length; i++) {
    if (FW._plugins[i].plugin === plugin) return FW;
  }
  var entry = {
    plugin: plugin,
    name: plugin.name || ('plugin_' + FW._plugins.length),
    options: options || {}
  };
  FW._plugins.push(entry);
  if (typeof plugin === 'function') {
    plugin(FW, entry.options);
  } else if (typeof plugin.install === 'function') {
    plugin.install(FW, entry.options);
  }
  return FW;
};

// ============================================================================
// 1. 4D MATH & TRANSFORM ENGINE
// ============================================================================

/**
 * 4-dimensional Euclidean vector (x, y, z, w).
 * @class
 * @param {number} [x=0]
 * @param {number} [y=0]
 * @param {number} [z=0]
 * @param {number} [w=0]
 */
FW.Vector4 = function Vector4(x, y, z, w) {
  this.x = x || 0;
  this.y = y || 0;
  this.z = z || 0;
  this.w = w || 0;
};

/**
 * Sets all four components.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} w
 * @returns {FW.Vector4}
 */
FW.Vector4.prototype.set = function (x, y, z, w) {
  this.x = x;
  this.y = y;
  this.z = z;
  this.w = w;
  return this;
};

/**
 * Copies components from another Vector4.
 * @param {FW.Vector4} v
 * @returns {FW.Vector4}
 */
FW.Vector4.prototype.copy = function (v) {
  this.x = v.x;
  this.y = v.y;
  this.z = v.z;
  this.w = v.w;
  return this;
};

/**
 * Returns a new Vector4 with identical components.
 * @returns {FW.Vector4}
 */
FW.Vector4.prototype.clone = function () {
  return new FW.Vector4(this.x, this.y, this.z, this.w);
};

/**
 * Adds another Vector4 to this vector.
 * @param {FW.Vector4} v
 * @returns {FW.Vector4}
 */
FW.Vector4.prototype.add = function (v) {
  this.x += v.x;
  this.y += v.y;
  this.z += v.z;
  this.w += v.w;
  return this;
};

/**
 * Subtracts another Vector4 from this vector.
 * @param {FW.Vector4} v
 * @returns {FW.Vector4}
 */
FW.Vector4.prototype.sub = function (v) {
  this.x -= v.x;
  this.y -= v.y;
  this.z -= v.z;
  this.w -= v.w;
  return this;
};

/**
 * Multiplies this vector by a scalar.
 * @param {number} s
 * @returns {FW.Vector4}
 */
FW.Vector4.prototype.scale = function (s) {
  this.x *= s;
  this.y *= s;
  this.z *= s;
  this.w *= s;
  return this;
};

/**
 * Computes the 4D dot product with another Vector4.
 * @param {FW.Vector4} v
 * @returns {number}
 */
FW.Vector4.prototype.dot = function (v) {
  return this.x * v.x + this.y * v.y + this.z * v.z + this.w * v.w;
};

/**
 * Returns the squared 4D Euclidean length.
 * @returns {number}
 */
FW.Vector4.prototype.lengthSq = function () {
  return this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w;
};

/**
 * Returns the 4D Euclidean length.
 * @returns {number}
 */
FW.Vector4.prototype.length = function () {
  return Math.sqrt(this.lengthSq());
};

/**
 * Returns the squared 4D Euclidean distance to another Vector4.
 * @param {FW.Vector4} v
 * @returns {number}
 */
FW.Vector4.prototype.distanceToSq = function (v) {
  var dx = this.x - v.x;
  var dy = this.y - v.y;
  var dz = this.z - v.z;
  var dw = this.w - v.w;
  return dx * dx + dy * dy + dz * dz + dw * dw;
};

/**
 * Returns the 4D Euclidean distance to another Vector4.
 * @param {FW.Vector4} v
 * @returns {number}
 */
FW.Vector4.prototype.distanceTo = function (v) {
  return Math.sqrt(this.distanceToSq(v));
};

/**
 * Normalizes this vector to unit 4D length.
 * @returns {FW.Vector4}
 */
FW.Vector4.prototype.normalize = function () {
  var len = this.length();
  if (len > FW.EPSILON) {
    var inv = 1 / len;
    this.x *= inv;
    this.y *= inv;
    this.z *= inv;
    this.w *= inv;
  } else {
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.w = 0;
  }
  return this;
};

/**
 * Linearly interpolates this vector toward target v by factor t.
 * @param {FW.Vector4} v
 * @param {number} t
 * @returns {FW.Vector4}
 */
FW.Vector4.prototype.lerp = function (v, t) {
  this.x += (v.x - this.x) * t;
  this.y += (v.y - this.y) * t;
  this.z += (v.z - this.z) * t;
  this.w += (v.w - this.w) * t;
  return this;
};

/**
 * Checks approximate equality with another Vector4.
 * @param {FW.Vector4} v
 * @param {number} [eps=1e-6]
 * @returns {boolean}
 */
FW.Vector4.prototype.equals = function (v, eps) {
  var e = eps !== undefined ? eps : FW.EPSILON;
  return (
    Math.abs(this.x - v.x) <= e &&
    Math.abs(this.y - v.y) <= e &&
    Math.abs(this.z - v.z) <= e &&
    Math.abs(this.w - v.w) <= e
  );
};

/**
 * Writes components into an array or TypedArray at offset.
 * @param {number[]|Float32Array} [out]
 * @param {number} [offset=0]
 * @returns {number[]|Float32Array}
 */
FW.Vector4.prototype.toArray = function (out, offset) {
  var arr = out || [0, 0, 0, 0];
  var i = offset || 0;
  arr[i] = this.x;
  arr[i + 1] = this.y;
  arr[i + 2] = this.z;
  arr[i + 3] = this.w;
  return arr;
};

/**
 * Represents 4D Euler angles across all 6 orthogonal rotation planes.
 * @class
 * @param {number} [xy=0]
 * @param {number} [xz=0]
 * @param {number} [yz=0]
 * @param {number} [xw=0]
 * @param {number} [yw=0]
 * @param {number} [zw=0]
 */
FW.Euler4D = function Euler4D(xy, xz, yz, xw, yw, zw) {
  this.xy = xy || 0;
  this.xz = xz || 0;
  this.yz = yz || 0;
  this.xw = xw || 0;
  this.yw = yw || 0;
  this.zw = zw || 0;
};

/**
 * Sets all 6 plane angles in radians.
 * @param {number} xy
 * @param {number} xz
 * @param {number} yz
 * @param {number} xw
 * @param {number} yw
 * @param {number} zw
 * @returns {FW.Euler4D}
 */
FW.Euler4D.prototype.set = function (xy, xz, yz, xw, yw, zw) {
  this.xy = xy;
  this.xz = xz;
  this.yz = yz;
  this.xw = xw;
  this.yw = yw;
  this.zw = zw;
  return this;
};

/**
 * Copies angles from another Euler4D.
 * @param {FW.Euler4D} e
 * @returns {FW.Euler4D}
 */
FW.Euler4D.prototype.copy = function (e) {
  this.xy = e.xy;
  this.xz = e.xz;
  this.yz = e.yz;
  this.xw = e.xw;
  this.yw = e.yw;
  this.zw = e.zw;
  return this;
};

/**
 * Clones this Euler4D instance.
 * @returns {FW.Euler4D}
 */
FW.Euler4D.prototype.clone = function () {
  return new FW.Euler4D(this.xy, this.xz, this.yz, this.xw, this.yw, this.zw);
};

/**
 * Converts these 6 plane angles into a 4x4 rotation Matrix4D.
 * @param {FW.Matrix4D} [out]
 * @returns {FW.Matrix4D}
 */
FW.Euler4D.prototype.toMatrix4D = function (out) {
  var m = out || new FW.Matrix4D();
  return m.fromEuler4D(this);
};

/**
 * Converts these 6 plane angles into a Rotor4D.
 * @param {FW.Rotor4D} [out]
 * @returns {FW.Rotor4D}
 */
FW.Euler4D.prototype.toRotor4D = function (out) {
  var r = out || new FW.Rotor4D();
  return r.fromEuler4D(this);
};

/**
 * Double-quaternion representation of a 4D SO(4) rotation.
 * Uses left and right unit quaternions (qL, qR) where v' = qL * v * qR^-1.
 * @class
 */
FW.Rotor4D = function Rotor4D() {
  this.lx = 0; this.ly = 0; this.lz = 0; this.lw = 1;
  this.rx = 0; this.ry = 0; this.rz = 0; this.rw = 1;
};

/**
 * Resets this rotor to identity.
 * @returns {FW.Rotor4D}
 */
FW.Rotor4D.prototype.identity = function () {
  this.lx = 0; this.ly = 0; this.lz = 0; this.lw = 1;
  this.rx = 0; this.ry = 0; this.rz = 0; this.rw = 1;
  return this;
};

/**
 * Copies from another Rotor4D.
 * @param {FW.Rotor4D} r
 * @returns {FW.Rotor4D}
 */
FW.Rotor4D.prototype.copy = function (r) {
  this.lx = r.lx; this.ly = r.ly; this.lz = r.lz; this.lw = r.lw;
  this.rx = r.rx; this.ry = r.ry; this.rz = r.rz; this.rw = r.rw;
  return this;
};

/**
 * Clones this Rotor4D.
 * @returns {FW.Rotor4D}
 */
FW.Rotor4D.prototype.clone = function () {
  return new FW.Rotor4D().copy(this);
};

/**
 * Normalizes both left and right unit quaternions.
 * @returns {FW.Rotor4D}
 */
FW.Rotor4D.prototype.normalize = function () {
  var lLen = Math.sqrt(this.lx * this.lx + this.ly * this.ly + this.lz * this.lz + this.lw * this.lw);
  if (lLen > FW.EPSILON) {
    var invL = 1 / lLen;
    this.lx *= invL; this.ly *= invL; this.lz *= invL; this.lw *= invL;
  } else {
    this.lx = 0; this.ly = 0; this.lz = 0; this.lw = 1;
  }
  var rLen = Math.sqrt(this.rx * this.rx + this.ry * this.ry + this.rz * this.rz + this.rw * this.rw);
  if (rLen > FW.EPSILON) {
    var invR = 1 / rLen;
    this.rx *= invR; this.ry *= invR; this.rz *= invR; this.rw *= invR;
  } else {
    this.rx = 0; this.ry = 0; this.rz = 0; this.rw = 1;
  }
  return this;
};

/**
 * Sets this rotor to a simple rotation in one of the 6 coordinate planes.
 * @param {'xy'|'xz'|'yz'|'xw'|'yw'|'zw'} plane
 * @param {number} angle Radians
 * @returns {FW.Rotor4D}
 */
FW.Rotor4D.prototype.fromPlaneAngle = function (plane, angle) {
  var half = angle * 0.5;
  var s = Math.sin(half);
  var c = Math.cos(half);
  this.identity();
  switch (plane) {
    case 'xy':
      this.lz = s; this.lw = c;
      this.rz = -s; this.rw = c;
      break;
    case 'xz':
      this.ly = -s; this.lw = c;
      this.ry = s; this.rw = c;
      break;
    case 'yz':
      this.lx = s; this.lw = c;
      this.rx = -s; this.rw = c;
      break;
    case 'xw':
      this.lx = s; this.lw = c;
      this.rx = s; this.rw = c;
      break;
    case 'yw':
      this.ly = s; this.lw = c;
      this.ry = s; this.rw = c;
      break;
    case 'zw':
      this.lz = s; this.lw = c;
      this.rz = s; this.rw = c;
      break;
  }
  return this;
};

/**
 * Multiplies this rotor by another rotor (this = this * other).
 * @param {FW.Rotor4D} b
 * @returns {FW.Rotor4D}
 */
FW.Rotor4D.prototype.multiply = function (b) {
  var alx = this.lx, aly = this.ly, alz = this.lz, alw = this.lw;
  var blx = b.lx, bly = b.ly, blz = b.lz, blw = b.lw;
  this.lx = alw * blx + alx * blw + aly * blz - alz * bly;
  this.ly = alw * bly - alx * blz + aly * blw + alz * blx;
  this.lz = alw * blz + alx * bly - aly * blx + alz * blw;
  this.lw = alw * blw - alx * blx - aly * bly - alz * blz;

  var arx = this.rx, ary = this.ry, arz = this.rz, arw = this.rw;
  var brx = b.rx, bry = b.ry, brz = b.rz, brw = b.rw;
  this.rx = arw * brx + arx * brw + ary * brz - arz * bry;
  this.ry = arw * bry - arx * brz + ary * brw + arz * brx;
  this.rz = arw * brz + arx * bry - ary * brx + arz * brw;
  this.rw = arw * brw - arx * brx - ary * bry - arz * brz;
  return this;
};

var _tmpRotor = new FW.Rotor4D();

/**
 * Builds this rotor from 6 Euler4D plane angles.
 * @param {FW.Euler4D} e
 * @returns {FW.Rotor4D}
 */
FW.Rotor4D.prototype.fromEuler4D = function (e) {
  this.identity();
  if (e.xy !== 0) this.multiply(_tmpRotor.fromPlaneAngle('xy', e.xy));
  if (e.xz !== 0) this.multiply(_tmpRotor.fromPlaneAngle('xz', e.xz));
  if (e.yz !== 0) this.multiply(_tmpRotor.fromPlaneAngle('yz', e.yz));
  if (e.xw !== 0) this.multiply(_tmpRotor.fromPlaneAngle('xw', e.xw));
  if (e.yw !== 0) this.multiply(_tmpRotor.fromPlaneAngle('yw', e.yw));
  if (e.zw !== 0) this.multiply(_tmpRotor.fromPlaneAngle('zw', e.zw));
  return this.normalize();
};

function _slerpQuat(ax, ay, az, aw, bx, by, bz, bw, t, out, prefix) {
  var dot = ax * bx + ay * by + az * bz + aw * bw;
  if (dot < 0) {
    bx = -bx; by = -by; bz = -bz; bw = -bw;
    dot = -dot;
  }
  var s0, s1;
  if (dot > 0.9995) {
    s0 = 1 - t;
    s1 = t;
  } else {
    var theta = Math.acos(Math.min(1, Math.max(-1, dot)));
    var sinTheta = Math.sin(theta);
    s0 = Math.sin((1 - t) * theta) / sinTheta;
    s1 = Math.sin(t * theta) / sinTheta;
  }
  out[prefix + 'x'] = s0 * ax + s1 * bx;
  out[prefix + 'y'] = s0 * ay + s1 * by;
  out[prefix + 'z'] = s0 * az + s1 * bz;
  out[prefix + 'w'] = s0 * aw + s1 * bw;
}

/**
 * Spherical linear interpolation (SLERP) between this rotor and target rotor b.
 * @param {FW.Rotor4D} b
 * @param {number} t Interpolation factor [0..1]
 * @returns {FW.Rotor4D}
 */
FW.Rotor4D.prototype.slerp = function (b, t) {
  _slerpQuat(this.lx, this.ly, this.lz, this.lw, b.lx, b.ly, b.lz, b.lw, t, this, 'l');
  _slerpQuat(this.rx, this.ry, this.rz, this.rw, b.rx, b.ry, b.rz, b.rw, t, this, 'r');
  return this.normalize();
};

/**
 * Rotates a 4D vector using this double-quaternion rotor (v' = qL * v * qR^-1).
 * @param {FW.Vector4} v
 * @param {FW.Vector4} [out]
 * @returns {FW.Vector4}
 */
FW.Rotor4D.prototype.rotateVector4 = function (v, out) {
  var res = out || new FW.Vector4();
  var vx = v.x, vy = v.y, vz = v.z, vw = v.w;
  var lx = this.lx, ly = this.ly, lz = this.lz, lw = this.lw;
  var tx = lw * vx + lx * vw + ly * vz - lz * vy;
  var ty = lw * vy - lx * vz + ly * vw + lz * vx;
  var tz = lw * vz + lx * vy - ly * vx + lz * vw;
  var tw = lw * vw - lx * vx - ly * vy - lz * vz;

  var rx = -this.rx, ry = -this.ry, rz = -this.rz, rw = this.rw;
  res.x = tw * rx + tx * rw + ty * rz - tz * ry;
  res.y = tw * ry - tx * rz + ty * rw + tz * rx;
  res.z = tw * rz + tx * ry - ty * rx + tz * rw;
  res.w = tw * rw - tx * rx - ty * ry - tz * rz;
  return res;
};

var _tmpVec4 = new FW.Vector4();

/**
 * Converts this Rotor4D into a 4x4 rotation Matrix4D.
 * @param {FW.Matrix4D} [out]
 * @returns {FW.Matrix4D}
 */
FW.Rotor4D.prototype.toMatrix4D = function (out) {
  var m = out || new FW.Matrix4D();
  var e = m.elements;
  this.rotateVector4(_tmpVec4.set(1, 0, 0, 0), _tmpVec4);
  e[0] = _tmpVec4.x; e[1] = _tmpVec4.y; e[2] = _tmpVec4.z; e[3] = _tmpVec4.w;
  this.rotateVector4(_tmpVec4.set(0, 1, 0, 0), _tmpVec4);
  e[4] = _tmpVec4.x; e[5] = _tmpVec4.y; e[6] = _tmpVec4.z; e[7] = _tmpVec4.w;
  this.rotateVector4(_tmpVec4.set(0, 0, 1, 0), _tmpVec4);
  e[8] = _tmpVec4.x; e[9] = _tmpVec4.y; e[10] = _tmpVec4.z; e[11] = _tmpVec4.w;
  this.rotateVector4(_tmpVec4.set(0, 0, 0, 1), _tmpVec4);
  e[12] = _tmpVec4.x; e[13] = _tmpVec4.y; e[14] = _tmpVec4.z; e[15] = _tmpVec4.w;
  return m;
};

/**
 * Column-major 4x4 matrix backed by Float32Array(16).
 * Used for 4D linear transformations (rotations in 6 planes) and 3D view/projection matrices.
 * @class
 */
FW.Matrix4D = function Matrix4D() {
  this.elements = new Float32Array(16);
  this.identity();
};

/**
 * Resets to the 4x4 identity matrix.
 * @returns {FW.Matrix4D}
 */
FW.Matrix4D.prototype.identity = function () {
  var e = this.elements;
  e[0] = 1; e[1] = 0; e[2] = 0; e[3] = 0;
  e[4] = 0; e[5] = 1; e[6] = 0; e[7] = 0;
  e[8] = 0; e[9] = 0; e[10] = 1; e[11] = 0;
  e[12] = 0; e[13] = 0; e[14] = 0; e[15] = 1;
  return this;
};

/**
 * Copies elements from another Matrix4D.
 * @param {FW.Matrix4D} m
 * @returns {FW.Matrix4D}
 */
FW.Matrix4D.prototype.copy = function (m) {
  this.elements.set(m.elements);
  return this;
};

/**
 * Clones this Matrix4D.
 * @returns {FW.Matrix4D}
 */
FW.Matrix4D.prototype.clone = function () {
  return new FW.Matrix4D().copy(this);
};

/**
 * Multiplies this = a * b.
 * @param {FW.Matrix4D} a
 * @param {FW.Matrix4D} b
 * @returns {FW.Matrix4D}
 */
FW.Matrix4D.prototype.multiplyMatrices = function (a, b) {
  var ae = a.elements;
  var be = b.elements;
  var te = this.elements;

  var a00 = ae[0], a01 = ae[4], a02 = ae[8], a03 = ae[12];
  var a10 = ae[1], a11 = ae[5], a12 = ae[9], a13 = ae[13];
  var a20 = ae[2], a21 = ae[6], a22 = ae[10], a23 = ae[14];
  var a30 = ae[3], a31 = ae[7], a32 = ae[11], a33 = ae[15];

  var b00 = be[0], b01 = be[4], b02 = be[8], b03 = be[12];
  var b10 = be[1], b11 = be[5], b12 = be[9], b13 = be[13];
  var b20 = be[2], b21 = be[6], b22 = be[10], b23 = be[14];
  var b30 = be[3], b31 = be[7], b32 = be[11], b33 = be[15];

  te[0] = a00 * b00 + a01 * b10 + a02 * b20 + a03 * b30;
  te[4] = a00 * b01 + a01 * b11 + a02 * b21 + a03 * b31;
  te[8] = a00 * b02 + a01 * b12 + a02 * b22 + a03 * b32;
  te[12] = a00 * b03 + a01 * b13 + a02 * b23 + a03 * b33;

  te[1] = a10 * b00 + a11 * b10 + a12 * b20 + a13 * b30;
  te[5] = a10 * b01 + a11 * b11 + a12 * b21 + a13 * b31;
  te[9] = a10 * b02 + a11 * b12 + a12 * b22 + a13 * b32;
  te[13] = a10 * b03 + a11 * b13 + a12 * b23 + a13 * b33;

  te[2] = a20 * b00 + a21 * b10 + a22 * b20 + a23 * b30;
  te[6] = a20 * b01 + a21 * b11 + a22 * b21 + a23 * b31;
  te[10] = a20 * b02 + a21 * b12 + a22 * b22 + a23 * b32;
  te[14] = a20 * b03 + a21 * b13 + a22 * b23 + a23 * b33;

  te[3] = a30 * b00 + a31 * b10 + a32 * b20 + a33 * b30;
  te[7] = a30 * b01 + a31 * b11 + a32 * b21 + a33 * b31;
  te[11] = a30 * b02 + a31 * b12 + a32 * b22 + a33 * b32;
  te[15] = a30 * b03 + a31 * b13 + a32 * b23 + a33 * b33;

  return this;
};

/**
 * Multiplies this = this * m.
 * @param {FW.Matrix4D} m
 * @returns {FW.Matrix4D}
 */
FW.Matrix4D.prototype.multiply = function (m) {
  return this.multiplyMatrices(this, m);
};

/**
 * Sets this matrix to a 4D rotation in the specified coordinate plane.
 * @param {'xy'|'xz'|'yz'|'xw'|'yw'|'zw'} plane
 * @param {number} angle Radians
 * @returns {FW.Matrix4D}
 */
FW.Matrix4D.prototype.makeRotationPlane = function (plane, angle) {
  this.identity();
  var c = Math.cos(angle);
  var s = Math.sin(angle);
  var e = this.elements;
  switch (plane) {
    case 'xy':
      e[0] = c; e[4] = -s;
      e[1] = s; e[5] = c;
      break;
    case 'xz':
      e[0] = c; e[8] = -s;
      e[2] = s; e[10] = c;
      break;
    case 'yz':
      e[5] = c; e[9] = -s;
      e[6] = s; e[10] = c;
      break;
    case 'xw':
      e[0] = c; e[12] = -s;
      e[3] = s; e[15] = c;
      break;
    case 'yw':
      e[5] = c; e[13] = -s;
      e[7] = s; e[15] = c;
      break;
    case 'zw':
      e[10] = c; e[14] = -s;
      e[11] = s; e[15] = c;
      break;
  }
  return this;
};

var _rotM = new FW.Matrix4D();

/**
 * Builds a 4x4 4D rotation matrix from Euler4D angles.
 * @param {FW.Euler4D} euler
 * @returns {FW.Matrix4D}
 */
FW.Matrix4D.prototype.fromEuler4D = function (euler) {
  this.identity();
  if (euler.xy !== 0) this.multiply(_rotM.makeRotationPlane('xy', euler.xy));
  if (euler.xz !== 0) this.multiply(_rotM.makeRotationPlane('xz', euler.xz));
  if (euler.yz !== 0) this.multiply(_rotM.makeRotationPlane('yz', euler.yz));
  if (euler.xw !== 0) this.multiply(_rotM.makeRotationPlane('xw', euler.xw));
  if (euler.yw !== 0) this.multiply(_rotM.makeRotationPlane('yw', euler.yw));
  if (euler.zw !== 0) this.multiply(_rotM.makeRotationPlane('zw', euler.zw));
  return this;
};

/**
 * Transforms a Vector4 by this 4x4 matrix.
 * @param {FW.Vector4} v
 * @param {FW.Vector4} [out]
 * @returns {FW.Vector4}
 */
FW.Matrix4D.prototype.transformVector4 = function (v, out) {
  var res = out || new FW.Vector4();
  var e = this.elements;
  var x = v.x, y = v.y, z = v.z, w = v.w;
  res.x = e[0] * x + e[4] * y + e[8] * z + e[12] * w;
  res.y = e[1] * x + e[5] * y + e[9] * z + e[13] * w;
  res.z = e[2] * x + e[6] * y + e[10] * z + e[14] * w;
  res.w = e[3] * x + e[7] * y + e[11] * z + e[15] * w;
  return res;
};

/**
 * Transforms a Vector4 by the transpose (inverse for orthonormal rotation) of this 4x4 matrix.
 * @param {FW.Vector4} v
 * @param {FW.Vector4} [out]
 * @returns {FW.Vector4}
 */
FW.Matrix4D.prototype.transformVector4Transposed = function (v, out) {
  var res = out || new FW.Vector4();
  var e = this.elements;
  var x = v.x, y = v.y, z = v.z, w = v.w;
  res.x = e[0] * x + e[1] * y + e[2] * z + e[3] * w;
  res.y = e[4] * x + e[5] * y + e[6] * z + e[7] * w;
  res.z = e[8] * x + e[9] * y + e[10] * z + e[11] * w;
  res.w = e[12] * x + e[13] * y + e[14] * z + e[15] * w;
  return res;
};

/**
 * Builds a 3D perspective projection matrix (column-major, WebGL NDC [-1,1]).
 * @param {number} fovRad Vertical field of view in radians
 * @param {number} aspect Viewport width / height
 * @param {number} near Near clip plane
 * @param {number} far Far clip plane
 * @returns {FW.Matrix4D}
 */
FW.Matrix4D.prototype.makePerspective = function (fovRad, aspect, near, far) {
  var f = 1.0 / Math.tan(fovRad * 0.5);
  var nf = 1 / (near - far);
  var e = this.elements;
  e[0] = f / (aspect || 1); e[1] = 0; e[2] = 0; e[3] = 0;
  e[4] = 0; e[5] = f; e[6] = 0; e[7] = 0;
  e[8] = 0; e[9] = 0; e[10] = (far + near) * nf; e[11] = -1;
  e[12] = 0; e[13] = 0; e[14] = 2 * far * near * nf; e[15] = 0;
  return this;
};

/**
 * Builds a 3D lookAt view matrix from eye (xyz), target (xyz), and up (xyz).
 * @param {FW.Vector4|{x:number,y:number,z:number}} eye
 * @param {FW.Vector4|{x:number,y:number,z:number}} target
 * @param {{x:number,y:number,z:number}} [up]
 * @returns {FW.Matrix4D}
 */
FW.Matrix4D.prototype.makeLookAt = function (eye, target, up) {
  var ux = up ? up.x : 0;
  var uy = up ? up.y : 1;
  var uz = up ? up.z : 0;

  var zx = eye.x - target.x;
  var zy = eye.y - target.y;
  var zz = eye.z - target.z;
  var zLen = Math.sqrt(zx * zx + zy * zy + zz * zz);
  if (zLen < FW.EPSILON) {
    zz = 1; zLen = 1;
  }
  zx /= zLen; zy /= zLen; zz /= zLen;

  var xx = uy * zz - uz * zy;
  var xy = uz * zx - ux * zz;
  var xz = ux * zy - uy * zx;
  var xLen = Math.sqrt(xx * xx + xy * xy + xz * xz);
  if (xLen < FW.EPSILON) {
    xx = 1; xy = 0; xz = 0;
  } else {
    xx /= xLen; xy /= xLen; xz /= xLen;
  }

  var yx = zy * xz - zz * xy;
  var yy = zz * xx - zx * xz;
  var yz = zx * xy - zy * xx;

  var e = this.elements;
  e[0] = xx; e[4] = xy; e[8] = xz; e[12] = -(xx * eye.x + xy * eye.y + xz * eye.z);
  e[1] = yx; e[5] = yy; e[9] = yz; e[13] = -(yx * eye.x + yy * eye.y + yz * eye.z);
  e[2] = zx; e[6] = zy; e[10] = zz; e[14] = -(zx * eye.x + zy * eye.y + zz * eye.z);
  e[3] = 0;  e[7] = 0;  e[11] = 0;  e[15] = 1;
  return this;
};

/**
 * Transposes this 4x4 matrix in place.
 * @returns {FW.Matrix4D}
 */
FW.Matrix4D.prototype.transpose = function () {
  var e = this.elements;
  var t;
  t = e[1]; e[1] = e[4]; e[4] = t;
  t = e[2]; e[2] = e[8]; e[8] = t;
  t = e[3]; e[3] = e[12]; e[12] = t;
  t = e[6]; e[6] = e[9]; e[9] = t;
  t = e[7]; e[7] = e[13]; e[13] = t;
  t = e[11]; e[11] = e[14]; e[14] = t;
  return this;
};

// ============================================================================
// 2. 4D POLYTOPE GENERATORS, MORPHING & SERIALIZATION
// ============================================================================

/**
 * Represents a 4D polytope composed of 4D vertices and tetrahedral cells.
 * Every 4D solid is stored as an indexed collection of tetrahedra (4 vertex indices each).
 * Pre-computes boundingRadius4D for fast W-axis hyperplane culling.
 * @class
 * @param {Float32Array} vertices Packed x,y,z,w vertex coordinates (4 floats per vertex)
 * @param {Uint16Array|Uint32Array} tetrahedra Packed 4 vertex indices per tetrahedron
 * @param {Float32Array} [normals4D] Optional 4D normal per tetrahedron (4 floats per tetrahedron)
 */
FW.Polytope = function Polytope(vertices, tetrahedra, normals4D) {
  this.vertices = vertices;
  this.vertexCount = vertices.length / 4;
  this.tetrahedra = tetrahedra;
  this.tetraCount = tetrahedra.length / 4;
  this.normals4D = normals4D || FW.Polytope.computeTetraNormals(vertices, tetrahedra);
  this.boundingRadius4D = 0;
  this.recomputeBoundingRadius();
};

/**
 * Recomputes boundingRadius4D in place without allocating.
 * @returns {number}
 */
FW.Polytope.prototype.recomputeBoundingRadius = function () {
  var maxR2 = 0;
  var verts = this.vertices;
  for (var i = 0; i < this.vertexCount; i++) {
    var o = i * 4;
    var x = verts[o];
    var y = verts[o + 1];
    var z = verts[o + 2];
    var w = verts[o + 3];
    var r2 = x * x + y * y + z * z + w * w;
    if (r2 > maxR2) maxR2 = r2;
  }
  this.boundingRadius4D = Math.sqrt(maxR2);
  return this.boundingRadius4D;
};

/**
 * Computes outward 4D unit normal for each tetrahedron in place into an existing Float32Array (Zero-GC).
 * @param {Float32Array} vertices
 * @param {Uint16Array|Uint32Array} tetrahedra
 * @param {Float32Array} outNormals
 * @returns {Float32Array}
 */
FW.Polytope.computeTetraNormalsInto = function (vertices, tetrahedra, outNormals) {
  var count = tetrahedra.length / 4;
  for (var i = 0; i < count; i++) {
    var i0 = tetrahedra[i * 4] * 4;
    var i1 = tetrahedra[i * 4 + 1] * 4;
    var i2 = tetrahedra[i * 4 + 2] * 4;
    var i3 = tetrahedra[i * 4 + 3] * 4;

    var cx = (vertices[i0] + vertices[i1] + vertices[i2] + vertices[i3]) * 0.25;
    var cy = (vertices[i0 + 1] + vertices[i1 + 1] + vertices[i2 + 1] + vertices[i3 + 1]) * 0.25;
    var cz = (vertices[i0 + 2] + vertices[i1 + 2] + vertices[i2 + 2] + vertices[i3 + 2]) * 0.25;
    var cw = (vertices[i0 + 3] + vertices[i1 + 3] + vertices[i2 + 3] + vertices[i3 + 3]) * 0.25;

    var ax = vertices[i1] - vertices[i0], ay = vertices[i1 + 1] - vertices[i0 + 1], az = vertices[i1 + 2] - vertices[i0 + 2], aw = vertices[i1 + 3] - vertices[i0 + 3];
    var bx = vertices[i2] - vertices[i0], by = vertices[i2 + 1] - vertices[i0 + 1], bz = vertices[i2 + 2] - vertices[i0 + 2], bw = vertices[i2 + 3] - vertices[i0 + 3];
    var dx = vertices[i3] - vertices[i0], dy = vertices[i3 + 1] - vertices[i0 + 1], dz = vertices[i3 + 2] - vertices[i0 + 2], dw = vertices[i3 + 3] - vertices[i0 + 3];

    var nx = (ay * (bz * dw - bw * dz) - az * (by * dw - bw * dy) + aw * (by * dz - bz * dy));
    var ny = -(ax * (bz * dw - bw * dz) - az * (bx * dw - bw * dx) + aw * (bx * dz - bz * dx));
    var nz = (ax * (by * dw - bw * dy) - ay * (bx * dw - bw * dx) + aw * (bx * dy - by * dx));
    var nw = -(ax * (by * dz - bz * dy) - ay * (bx * dz - bz * dx) + az * (bx * dy - by * dx));

    var len = Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
    if (len < FW.EPSILON) {
      nx = cx; ny = cy; nz = cz; nw = cw;
      len = Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw) || 1;
    }
    if (nx * cx + ny * cy + nz * cz + nw * cw < 0) {
      nx = -nx; ny = -ny; nz = -nz; nw = -nw;
    }
    var inv = 1 / len;
    outNormals[i * 4] = nx * inv;
    outNormals[i * 4 + 1] = ny * inv;
    outNormals[i * 4 + 2] = nz * inv;
    outNormals[i * 4 + 3] = nw * inv;
  }
  return outNormals;
};

/**
 * Computes outward 4D unit normal for each tetrahedron via 4D centroid/wedge approximation.
 * @param {Float32Array} vertices
 * @param {Uint16Array|Uint32Array} tetrahedra
 * @returns {Float32Array}
 */
FW.Polytope.computeTetraNormals = function (vertices, tetrahedra) {
  var normals = new Float32Array(tetrahedra.length);
  return FW.Polytope.computeTetraNormalsInto(vertices, tetrahedra, normals);
};

function _pushCube5TetraExact(out, v000, v100, v010, v110, v001, v101, v011, v111) {
  out.push(v000, v110, v101, v011);
  out.push(v100, v000, v110, v101);
  out.push(v010, v000, v110, v011);
  out.push(v001, v000, v101, v011);
  out.push(v111, v110, v101, v011);
}

/**
 * Creates a Tesseract (8-cell / Hypercube) decomposed into 40 tetrahedra.
 * @param {number} [size=1] Side length
 * @returns {FW.Polytope}
 */
FW.Polytope.createTesseract = function (size) {
  var h = (size !== undefined ? size : 1) * 0.5;
  var verts = new Float32Array(16 * 4);
  for (var i = 0; i < 16; i++) {
    verts[i * 4]     = (i & 1) ? h : -h;
    verts[i * 4 + 1] = (i & 2) ? h : -h;
    verts[i * 4 + 2] = (i & 4) ? h : -h;
    verts[i * 4 + 3] = (i & 8) ? h : -h;
  }

  var tets = [];
  for (var axis = 0; axis < 4; axis++) {
    for (var sign = 0; sign < 2; sign++) {
      var idx = function (a, b, c) {
        var bits = [0, 0, 0, 0];
        var free = [a, b, c];
        var fi = 0;
        for (var k = 0; k < 4; k++) {
          bits[k] = (k === axis) ? sign : free[fi++];
        }
        return bits[0] | (bits[1] << 1) | (bits[2] << 2) | (bits[3] << 3);
      };
      _pushCube5TetraExact(
        tets,
        idx(0, 0, 0), idx(1, 0, 0), idx(0, 1, 0), idx(1, 1, 0),
        idx(0, 0, 1), idx(1, 0, 1), idx(0, 1, 1), idx(1, 1, 1)
      );
    }
  }
  return new FW.Polytope(verts, new Uint16Array(tets));
};

/**
 * Creates a Pentachoron (5-cell / 4D Simplex) decomposed into 5 tetrahedra.
 * @param {number} [size=1] Circumradius scale
 * @returns {FW.Polytope}
 */
FW.Polytope.createPentachoron = function (size) {
  var s = (size !== undefined ? size : 1) * 0.7;
  var verts = new Float32Array(5 * 4);
  var r5 = [
    [ 1,  1,  1, -1 / Math.sqrt(5)],
    [ 1, -1, -1, -1 / Math.sqrt(5)],
    [-1,  1, -1, -1 / Math.sqrt(5)],
    [-1, -1,  1, -1 / Math.sqrt(5)],
    [ 0,  0,  0,  4 / Math.sqrt(5)]
  ];
  for (var i = 0; i < 5; i++) {
    var len = Math.sqrt(r5[i][0] * r5[i][0] + r5[i][1] * r5[i][1] + r5[i][2] * r5[i][2] + r5[i][3] * r5[i][3]);
    verts[i * 4] = (r5[i][0] / len) * s;
    verts[i * 4 + 1] = (r5[i][1] / len) * s;
    verts[i * 4 + 2] = (r5[i][2] / len) * s;
    verts[i * 4 + 3] = (r5[i][3] / len) * s;
  }
  var tets = new Uint16Array([
    0, 1, 2, 3,
    0, 1, 2, 4,
    0, 1, 3, 4,
    0, 2, 3, 4,
    1, 2, 3, 4
  ]);
  return new FW.Polytope(verts, tets);
};

/**
 * Creates a Hexadecachoron (16-cell / 4D Cross-Polytope) decomposed into 16 tetrahedra.
 * @param {number} [size=1] Radius
 * @returns {FW.Polytope}
 */
FW.Polytope.createHexadecachoron = function (size) {
  var r = (size !== undefined ? size : 1) * 0.75;
  var verts = new Float32Array([
    r, 0, 0, 0,   -r, 0, 0, 0,
    0, r, 0, 0,    0, -r, 0, 0,
    0, 0, r, 0,    0, 0, -r, 0,
    0, 0, 0, r,    0, 0, 0, -r
  ]);
  var tets = [];
  for (var sx = 0; sx < 2; sx++) {
    for (var sy = 0; sy < 2; sy++) {
      for (var sz = 0; sz < 2; sz++) {
        for (var sw = 0; sw < 2; sw++) {
          tets.push(sx, 2 + sy, 4 + sz, 6 + sw);
        }
      }
    }
  }
  return new FW.Polytope(verts, new Uint16Array(tets));
};

/**
 * Creates an Icositetrachoron (24-cell) decomposed into 96 tetrahedra.
 * @param {number} [size=1] Scale factor
 * @returns {FW.Polytope}
 */
FW.Polytope.createIcositetrachoron = function (size) {
  var s = (size !== undefined ? size : 1) * 0.6;
  var invSqrt2 = 1 / Math.SQRT2 * s;
  var vList = [];
  for (var i = 0; i < 4; i++) {
    for (var j = i + 1; j < 4; j++) {
      for (var si = -1; si <= 1; si += 2) {
        for (var sj = -1; sj <= 1; sj += 2) {
          var v = [0, 0, 0, 0];
          v[i] = si * invSqrt2;
          v[j] = sj * invSqrt2;
          vList.push(v);
        }
      }
    }
  }
  var verts = new Float32Array(24 * 4);
  for (var vi = 0; vi < 24; vi++) {
    verts[vi * 4] = vList[vi][0];
    verts[vi * 4 + 1] = vList[vi][1];
    verts[vi * 4 + 2] = vList[vi][2];
    verts[vi * 4 + 3] = vList[vi][3];
  }

  var cellNormals = [];
  for (var a = 0; a < 4; a++) {
    for (var sa = -1; sa <= 1; sa += 2) {
      var cn = [0, 0, 0, 0];
      cn[a] = sa;
      cellNormals.push(cn);
    }
  }
  for (var sx = -1; sx <= 1; sx += 2) {
    for (var sy = -1; sy <= 1; sy += 2) {
      for (var sz = -1; sz <= 1; sz += 2) {
        for (var sw = -1; sw <= 1; sw += 2) {
          cellNormals.push([sx * 0.5, sy * 0.5, sz * 0.5, sw * 0.5]);
        }
      }
    }
  }

  var tets = [];
  for (var ci = 0; ci < cellNormals.length; ci++) {
    var n = cellNormals[ci];
    var cellVerts = [];
    for (var k = 0; k < 24; k++) {
      var dot = (vList[k][0] * n[0] + vList[k][1] * n[1] + vList[k][2] * n[2] + vList[k][3] * n[3]) / invSqrt2;
      if (dot > 0.99) {
        cellVerts.push(k);
      }
    }
    var p0 = cellVerts[0];
    var p1 = -1;
    var minDot = Infinity;
    for (var m = 1; m < cellVerts.length; m++) {
      var q = cellVerts[m];
      var d = vList[p0][0] * vList[q][0] + vList[p0][1] * vList[q][1] + vList[p0][2] * vList[q][2] + vList[p0][3] * vList[q][3];
      if (d < minDot) {
        minDot = d;
        p1 = q;
      }
    }
    var eq = [];
    for (var m2 = 0; m2 < cellVerts.length; m2++) {
      if (cellVerts[m2] !== p0 && cellVerts[m2] !== p1) {
        eq.push(cellVerts[m2]);
      }
    }
    var e0 = eq[0];
    var ordered = [e0];
    var rest = [eq[1], eq[2], eq[3]];
    var oppIdx = 0;
    var smallest = Infinity;
    for (var r = 0; r < 3; r++) {
      var q2 = rest[r];
      var d2 = vList[e0][0] * vList[q2][0] + vList[e0][1] * vList[q2][1] + vList[e0][2] * vList[q2][2] + vList[e0][3] * vList[q2][3];
      if (d2 < smallest) {
        smallest = d2;
        oppIdx = r;
      }
    }
    var eOpp = rest.splice(oppIdx, 1)[0];
    ordered.push(rest[0], eOpp, rest[1]);

    for (var e = 0; e < 4; e++) {
      tets.push(p0, p1, ordered[e], ordered[(e + 1) % 4]);
    }
  }

  return new FW.Polytope(verts, new Uint16Array(tets));
};

/**
 * Creates a Hypersphere (3-sphere S^3) approximated as a tetrahedral boundary shell.
 * @param {number} [radius=1]
 * @param {number} [segments=4] Subdivision count per cube face axis
 * @returns {FW.Polytope}
 */
FW.Polytope.createHypersphere = function (radius, segments) {
  var rad = radius !== undefined ? radius : 1;
  var seg = Math.max(2, Math.min(10, segments !== undefined ? segments : 4));
  var step = 2 / seg;
  var vertMap = Object.create(null);
  var vertArr = [];
  var tets = [];

  function getVert(ix, iy, iz, iw) {
    var key = ix + ',' + iy + ',' + iz + ',' + iw;
    if (vertMap[key] !== undefined) return vertMap[key];
    var x = -1 + ix * step;
    var y = -1 + iy * step;
    var z = -1 + iz * step;
    var w = -1 + iw * step;
    var len = Math.sqrt(x * x + y * y + z * z + w * w) || 1;
    var idx = vertArr.length / 4;
    vertArr.push((x / len) * rad, (y / len) * rad, (z / len) * rad, (w / len) * rad);
    vertMap[key] = idx;
    return idx;
  }

  for (var axis = 0; axis < 4; axis++) {
    for (var side = 0; side < 2; side++) {
      var fixed = side === 0 ? 0 : seg;
      for (var a = 0; a < seg; a++) {
        for (var b = 0; b < seg; b++) {
          for (var c = 0; c < seg; c++) {
            var idxFn = function (da, db, dc) {
              var coords = [0, 0, 0, 0];
              var vals = [a + da, b + db, c + dc];
              var vi = 0;
              for (var k = 0; k < 4; k++) {
                coords[k] = (k === axis) ? fixed : vals[vi++];
              }
              return getVert(coords[0], coords[1], coords[2], coords[3]);
            };
            _pushCube5TetraExact(
              tets,
              idxFn(0, 0, 0), idxFn(1, 0, 0), idxFn(0, 1, 0), idxFn(1, 1, 0),
              idxFn(0, 0, 1), idxFn(1, 0, 1), idxFn(0, 1, 1), idxFn(1, 1, 1)
            );
          }
        }
      }
    }
  }

  var IndexArray = vertArr.length / 4 > 65535 ? Uint32Array : Uint16Array;
  return new FW.Polytope(new Float32Array(vertArr), new IndexArray(tets));
};

/**
 * Creates a 4D Clifford Torus (S^1 x S^1 embedded in S^3 with radial shell thickness)
 * decomposed into tetrahedral cells.
 * @param {number} [majorRadius=0.7] Radius in the XY plane
 * @param {number} [minorRadius=0.7] Radius in the ZW plane
 * @param {number} [uSegments=16] Angular subdivisions in XY
 * @param {number} [vSegments=16] Angular subdivisions in ZW
 * @param {number} [thickness=0.14] Radial shell thickness in 4D
 * @returns {FW.Polytope}
 */
FW.Polytope.createCliffordTorus = function (majorRadius, minorRadius, uSegments, vSegments, thickness) {
  var R1 = majorRadius !== undefined ? majorRadius : 0.7;
  var R2 = minorRadius !== undefined ? minorRadius : 0.7;
  var uSeg = Math.max(4, uSegments !== undefined ? uSegments : 16);
  var vSeg = Math.max(4, vSegments !== undefined ? vSegments : 16);
  var thick = thickness !== undefined ? thickness : 0.14;

  var vertArr = [];
  var tets = [];
  var ringStride = vSeg;

  // Inner and outer shell layers along the 4D radial direction
  for (var layer = 0; layer < 2; layer++) {
    var scaleOff = layer === 0 ? (1 - thick) : (1 + thick);
    for (var iu = 0; iu < uSeg; iu++) {
      var u = (iu / uSeg) * Math.PI * 2;
      var cu = Math.cos(u);
      var su = Math.sin(u);
      for (var iv = 0; iv < vSeg; iv++) {
        var v = (iv / vSeg) * Math.PI * 2;
        var cv = Math.cos(v);
        var sv = Math.sin(v);
        vertArr.push(R1 * cu * scaleOff, R1 * su * scaleOff, R2 * cv * scaleOff, R2 * sv * scaleOff);
      }
    }
  }

  var layerOffset = uSeg * vSeg;
  for (var iu2 = 0; iu2 < uSeg; iu2++) {
    var nextU = (iu2 + 1) % uSeg;
    for (var iv2 = 0; iv2 < vSeg; iv2++) {
      var nextV = (iv2 + 1) % vSeg;
      var i00 = iu2 * ringStride + iv2;
      var i10 = nextU * ringStride + iv2;
      var i01 = iu2 * ringStride + nextV;
      var i11 = nextU * ringStride + nextV;

      _pushCube5TetraExact(
        tets,
        i00, i10, i01, i11,
        layerOffset + i00, layerOffset + i10, layerOffset + i01, layerOffset + i11
      );
    }
  }

  var IndexArray = vertArr.length / 4 > 65535 ? Uint32Array : Uint16Array;
  return new FW.Polytope(new Float32Array(vertArr), new IndexArray(tets));
};

/**
 * Creates a 4D Duocylinder (D^2 x D^2: x^2+y^2 <= r1^2, z^2+w^2 <= r2^2)
 * decomposed into tetrahedral cells across both boundary 3-manifolds (S^1 x D^2 and D^2 x S^1).
 * @param {number} [radius1=0.75] Disk radius in XY
 * @param {number} [radius2=0.75] Disk radius in ZW
 * @param {number} [segments1=14] Angular segments in XY
 * @param {number} [segments2=14] Angular segments in ZW
 * @returns {FW.Polytope}
 */
FW.Polytope.createDuocylinder = function (radius1, radius2, segments1, segments2) {
  var r1 = radius1 !== undefined ? radius1 : 0.75;
  var r2 = radius2 !== undefined ? radius2 : 0.75;
  var s1 = Math.max(4, segments1 !== undefined ? segments1 : 14);
  var s2 = Math.max(4, segments2 !== undefined ? segments2 : 14);

  var vertArr = [];
  var tets = [];

  // Manifold A: (r1*cos u, r1*sin u, 0, 0) center + Clifford boundary (r1*cos u, r1*sin u, r2*cos v, r2*sin v)
  // Manifold B: (0, 0, r2*cos v, r2*sin v) center + Clifford boundary
  var boundaryStart = 0;
  for (var iu = 0; iu < s1; iu++) {
    var u = (iu / s1) * Math.PI * 2;
    var cu = Math.cos(u), su = Math.sin(u);
    for (var iv = 0; iv < s2; iv++) {
      var v = (iv / s2) * Math.PI * 2;
      vertArr.push(r1 * cu, r1 * su, r2 * Math.cos(v), r2 * Math.sin(v));
    }
  }

  var axisAStart = vertArr.length / 4;
  for (var ia = 0; ia < s1; ia++) {
    var ua = (ia / s1) * Math.PI * 2;
    vertArr.push(r1 * Math.cos(ua), r1 * Math.sin(ua), 0, 0);
  }

  var axisBStart = vertArr.length / 4;
  for (var ib = 0; ib < s2; ib++) {
    var vb = (ib / s2) * Math.PI * 2;
    vertArr.push(0, 0, r2 * Math.cos(vb), r2 * Math.sin(vb));
  }

  for (var u0 = 0; u0 < s1; u0++) {
    var u1 = (u0 + 1) % s1;
    var a0 = axisAStart + u0;
    var a1 = axisAStart + u1;
    for (var v0 = 0; v0 < s2; v0++) {
      var v1 = (v0 + 1) % s2;
      var p00 = boundaryStart + u0 * s2 + v0;
      var p10 = boundaryStart + u1 * s2 + v0;
      var p01 = boundaryStart + u0 * s2 + v1;
      var p11 = boundaryStart + u1 * s2 + v1;

      // Wedge from axis A circle to boundary quad (decomposed into 3 tetrahedra)
      tets.push(a0, a1, p00, p01);
      tets.push(a1, p00, p10, p11);
      tets.push(a1, p00, p01, p11);

      // Wedge from axis B circle to boundary quad
      var b0 = axisBStart + v0;
      var b1 = axisBStart + v1;
      tets.push(b0, b1, p00, p10);
      tets.push(b1, p00, p01, p11);
      tets.push(b1, p00, p10, p11);
    }
  }

  var IndexArray = vertArr.length / 4 > 65535 ? Uint32Array : Uint16Array;
  return new FW.Polytope(new Float32Array(vertArr), new IndexArray(tets));
};

/**
 * Creates a 4D Spherinder (3D sphere extruded along the W-axis: S^2 x I)
 * decomposed into tetrahedral cells including lateral walls and two 3-ball endcaps.
 * @param {number} [radius=0.75] 3D sphere radius
 * @param {number} [heightW=1.2] Extent along the W axis
 * @param {number} [segments=12] Latitudinal/longitudinal resolution
 * @returns {FW.Polytope}
 */
FW.Polytope.createSpherinder = function (radius, heightW, segments) {
  var rad = radius !== undefined ? radius : 0.75;
  var hw = (heightW !== undefined ? heightW : 1.2) * 0.5;
  var seg = Math.max(4, segments !== undefined ? segments : 12);
  var rings = Math.max(3, Math.floor(seg * 0.75));

  // Build 3D UV sphere triangles first, then extrude along W via createHyperprism
  var verts3D = [];
  var tris3D = [];

  for (var r = 0; r <= rings; r++) {
    var phi = (r / rings) * Math.PI;
    var sinPhi = Math.sin(phi);
    var cosPhi = Math.cos(phi);
    for (var s = 0; s <= seg; s++) {
      var theta = (s / seg) * Math.PI * 2;
      verts3D.push(
        rad * sinPhi * Math.cos(theta),
        rad * cosPhi,
        rad * sinPhi * Math.sin(theta)
      );
    }
  }

  var rowStride = seg + 1;
  for (var r2 = 0; r2 < rings; r2++) {
    for (var s2 = 0; s2 < seg; s2++) {
      var i00 = r2 * rowStride + s2;
      var i10 = (r2 + 1) * rowStride + s2;
      var i01 = r2 * rowStride + (s2 + 1);
      var i11 = (r2 + 1) * rowStride + (s2 + 1);
      if (r2 !== 0) tris3D.push(i00, i10, i11);
      if (r2 !== rings - 1) tris3D.push(i00, i11, i01);
    }
  }

  return FW.Polytope.createHyperprism(verts3D, tris3D, hw * 2, true);
};

/**
 * Creates a Hexecontachoron (600-cell / Tetraplex) with 120 vertices and 600 regular tetrahedral cells.
 * @param {number} [size=1] Circumradius scale
 * @returns {FW.Polytope}
 */
FW.Polytope.createHexecontachoron = function (size) {
  var scale = size !== undefined ? size : 1;
  var phi = (1 + Math.sqrt(5)) * 0.5;
  var invPhi = 1 / phi;
  var raw = [];

  // 1) 8 vertices: permutations of (+-1, 0, 0, 0)
  for (var a = 0; a < 4; a++) {
    for (var sa = -1; sa <= 1; sa += 2) {
      var v = [0, 0, 0, 0];
      v[a] = sa;
      raw.push(v);
    }
  }

  // 2) 16 vertices: (+-0.5, +-0.5, +-0.5, +-0.5)
  for (var sx = -1; sx <= 1; sx += 2) {
    for (var sy = -1; sy <= 1; sy += 2) {
      for (var sz = -1; sz <= 1; sz += 2) {
        for (var sw = -1; sw <= 1; sw += 2) {
          raw.push([sx * 0.5, sy * 0.5, sz * 0.5, sw * 0.5]);
        }
      }
    }
  }

  // 3) 96 vertices: even permutations of (+-phi/2, +-0.5, +-1/(2*phi), 0)
  var evenPerms = [
    [0, 1, 2, 3], [0, 2, 3, 1], [0, 3, 1, 2],
    [1, 0, 3, 2], [1, 2, 0, 3], [1, 3, 2, 0],
    [2, 0, 1, 3], [2, 1, 3, 0], [2, 3, 0, 1],
    [3, 0, 2, 1], [3, 1, 0, 2], [3, 2, 1, 0]
  ];
  var baseVals = [phi * 0.5, 0.5, invPhi * 0.5, 0];
  for (var p = 0; p < evenPerms.length; p++) {
    var perm = evenPerms[p];
    for (var s0 = -1; s0 <= 1; s0 += 2) {
      for (var s1 = -1; s1 <= 1; s1 += 2) {
        for (var s2 = -1; s2 <= 1; s2 += 2) {
          var vp = [0, 0, 0, 0];
          vp[perm[0]] = s0 * baseVals[0];
          vp[perm[1]] = s1 * baseVals[1];
          vp[perm[2]] = s2 * baseVals[2];
          vp[perm[3]] = 0;
          raw.push(vp);
        }
      }
    }
  }

  var n = raw.length; // 120
  var verts = new Float32Array(n * 4);
  for (var i = 0; i < n; i++) {
    verts[i * 4] = raw[i][0] * scale;
    verts[i * 4 + 1] = raw[i][1] * scale;
    verts[i * 4 + 2] = raw[i][2] * scale;
    verts[i * 4 + 3] = raw[i][3] * scale;
  }

  // Adjacent vertices on unit 600-cell satisfy dot product == phi / 2 (~0.809017)
  var adjDotMin = phi * 0.5 - 0.02;
  var adj = new Array(n);
  for (var i2 = 0; i2 < n; i2++) adj[i2] = [];

  for (var u = 0; u < n; u++) {
    var vu = raw[u];
    for (var w = u + 1; w < n; w++) {
      var vw = raw[w];
      var dot = vu[0] * vw[0] + vu[1] * vw[1] + vu[2] * vw[2] + vu[3] * vw[3];
      if (dot > adjDotMin) {
        adj[u].push(w);
      }
    }
  }

  // Find all 600 4-cliques (ordered u < v < k < l)
  var adjLookup = new Uint8Array(n * n);
  for (var u2 = 0; u2 < n; u2++) {
    for (var idx = 0; idx < adj[u2].length; idx++) {
      adjLookup[u2 * n + adj[u2][idx]] = 1;
    }
  }

  var tets = [];
  for (var a0 = 0; a0 < n; a0++) {
    var na = adj[a0];
    for (var bi = 0; bi < na.length; bi++) {
      var a1 = na[bi];
      for (var ci = bi + 1; ci < na.length; ci++) {
        var a2 = na[ci];
        if (!adjLookup[a1 * n + a2]) continue;
        for (var di = ci + 1; di < na.length; di++) {
          var a3 = na[di];
          if (adjLookup[a1 * n + a3] && adjLookup[a2 * n + a3]) {
            tets.push(a0, a1, a2, a3);
          }
        }
      }
    }
  }

  return new FW.Polytope(verts, new Uint16Array(tets));
};

/**
 * Extrudes any 3D triangle mesh along the W-axis into a 4D Hyperprism.
 * Each 3D triangle (a, b, c) forms a 4D triangular prism decomposed into 3 tetrahedra,
 * plus optional 3D endcap tetrahedra anchored at the 3D centroid.
 * @param {number[]|Float32Array} baseVertices3D Packed x,y,z coordinates (3 floats per vertex)
 * @param {number[]|Uint16Array|Uint32Array} baseIndices3D Packed triangle indices (3 indices per triangle)
 * @param {number} [heightW=1] Total extrusion length along W
 * @param {boolean} [capped=true] Whether to close the W = -h/2 and W = +h/2 3D endcaps
 * @returns {FW.Polytope}
 */
FW.Polytope.createHyperprism = function (baseVertices3D, baseIndices3D, heightW, capped) {
  var hw = (heightW !== undefined ? heightW : 1) * 0.5;
  var addCaps = capped !== false;
  var v3Count = baseVertices3D.length / 3;
  var triCount = baseIndices3D.length / 3;

  var cx = 0, cy = 0, cz = 0;
  for (var i = 0; i < v3Count; i++) {
    cx += baseVertices3D[i * 3];
    cy += baseVertices3D[i * 3 + 1];
    cz += baseVertices3D[i * 3 + 2];
  }
  if (v3Count > 0) {
    cx /= v3Count; cy /= v3Count; cz /= v3Count;
  }

  var totalVerts = v3Count * 2 + (addCaps ? 2 : 0);
  var verts = new Float32Array(totalVerts * 4);
  for (var v = 0; v < v3Count; v++) {
    var x = baseVertices3D[v * 3];
    var y = baseVertices3D[v * 3 + 1];
    var z = baseVertices3D[v * 3 + 2];
    // Bottom copy (w = -hw)
    verts[v * 4] = x;
    verts[v * 4 + 1] = y;
    verts[v * 4 + 2] = z;
    verts[v * 4 + 3] = -hw;
    // Top copy (w = +hw)
    var tv = (v3Count + v) * 4;
    verts[tv] = x;
    verts[tv + 1] = y;
    verts[tv + 2] = z;
    verts[tv + 3] = hw;
  }

  var capBotIdx = v3Count * 2;
  var capTopIdx = v3Count * 2 + 1;
  if (addCaps) {
    verts[capBotIdx * 4] = cx;
    verts[capBotIdx * 4 + 1] = cy;
    verts[capBotIdx * 4 + 2] = cz;
    verts[capBotIdx * 4 + 3] = -hw;

    verts[capTopIdx * 4] = cx;
    verts[capTopIdx * 4 + 1] = cy;
    verts[capTopIdx * 4 + 2] = cz;
    verts[capTopIdx * 4 + 3] = hw;
  }

  var tets = [];
  for (var t = 0; t < triCount; t++) {
    var a0 = baseIndices3D[t * 3];
    var b0 = baseIndices3D[t * 3 + 1];
    var c0 = baseIndices3D[t * 3 + 2];
    var a1 = a0 + v3Count;
    var b1 = b0 + v3Count;
    var c1 = c0 + v3Count;

    // Prism -> 3 tetrahedra
    tets.push(a0, b0, c0, c1);
    tets.push(a0, b0, b1, c1);
    tets.push(a0, a1, b1, c1);

    if (addCaps) {
      tets.push(a0, b0, c0, capBotIdx);
      tets.push(a1, b1, c1, capTopIdx);
    }
  }

  var IndexArray = totalVerts > 65535 ? Uint32Array : Uint16Array;
  return new FW.Polytope(verts, new IndexArray(tets));
};

/**
 * Merges multiple Polytopes (with optional local 4D transforms) into a single Polytope.
 * @param {FW.Polytope[]} polytopes
 * @param {Array<{position?:FW.Vector4, rotation?:FW.Euler4D, scale?:FW.Vector4}>} [transforms]
 * @returns {FW.Polytope}
 */
FW.Polytope.merge = function (polytopes, transforms) {
  var totalVerts = 0;
  var totalTetIdx = 0;
  for (var i = 0; i < polytopes.length; i++) {
    totalVerts += polytopes[i].vertexCount;
    totalTetIdx += polytopes[i].tetraCount * 4;
  }

  var verts = new Float32Array(totalVerts * 4);
  var IndexArray = totalVerts > 65535 ? Uint32Array : Uint16Array;
  var tets = new IndexArray(totalTetIdx);
  var rotMat = new FW.Matrix4D();

  var vCursor = 0;
  var tCursor = 0;
  for (var p = 0; p < polytopes.length; p++) {
    var poly = polytopes[p];
    var tr = transforms && transforms[p] ? transforms[p] : null;
    var pos = tr && tr.position ? tr.position : null;
    var scl = tr && tr.scale ? tr.scale : null;
    var hasRot = !!(tr && tr.rotation);
    if (hasRot) rotMat.fromEuler4D(tr.rotation);

    var px = pos ? pos.x : 0, py = pos ? pos.y : 0, pz = pos ? pos.z : 0, pw = pos ? pos.w : 0;
    var sx = scl ? scl.x : 1, sy = scl ? scl.y : 1, sz = scl ? scl.z : 1, sw = scl ? scl.w : 1;
    var m = rotMat.elements;
    var srcV = poly.vertices;

    for (var vi = 0; vi < poly.vertexCount; vi++) {
      var so = vi * 4;
      var doff = (vCursor + vi) * 4;
      var x = srcV[so] * sx;
      var y = srcV[so + 1] * sy;
      var z = srcV[so + 2] * sz;
      var w = srcV[so + 3] * sw;
      if (hasRot) {
        verts[doff]     = m[0] * x + m[4] * y + m[8] * z  + m[12] * w + px;
        verts[doff + 1] = m[1] * x + m[5] * y + m[9] * z  + m[13] * w + py;
        verts[doff + 2] = m[2] * x + m[6] * y + m[10] * z + m[14] * w + pz;
        verts[doff + 3] = m[3] * x + m[7] * y + m[11] * z + m[15] * w + pw;
      } else {
        verts[doff]     = x + px;
        verts[doff + 1] = y + py;
        verts[doff + 2] = z + pz;
        verts[doff + 3] = w + pw;
      }
    }

    var srcT = poly.tetrahedra;
    for (var ti = 0; ti < srcT.length; ti++) {
      tets[tCursor++] = srcT[ti] + vCursor;
    }
    vCursor += poly.vertexCount;
  }

  return new FW.Polytope(verts, tets);
};

/**
 * Merges another Polytope into a new combined Polytope.
 * @param {FW.Polytope} other
 * @param {{position?:FW.Vector4, rotation?:FW.Euler4D, scale?:FW.Vector4}} [otherTransform]
 * @returns {FW.Polytope}
 */
FW.Polytope.prototype.merge = function (other, otherTransform) {
  return FW.Polytope.merge([this, other], [null, otherTransform || null]);
};

/**
 * Serializes this Polytope into a plain JSON-compatible object.
 * @returns {Object}
 */
FW.Polytope.prototype.toJSON = function () {
  return {
    format: 'FourworldPolytope',
    version: FW.VERSION,
    vertexCount: this.vertexCount,
    tetraCount: this.tetraCount,
    vertices: Array.prototype.slice.call(this.vertices),
    tetrahedra: Array.prototype.slice.call(this.tetrahedra),
    normals4D: Array.prototype.slice.call(this.normals4D)
  };
};

/**
 * Deserializes a Polytope from a JSON string or parsed object.
 * @param {string|Object} json
 * @returns {FW.Polytope}
 */
FW.Polytope.fromJSON = function (json) {
  var data = typeof json === 'string' ? JSON.parse(json) : json;
  var verts = new Float32Array(data.vertices);
  var vCount = verts.length / 4;
  var IndexArray = vCount > 65535 ? Uint32Array : Uint16Array;
  var tets = new IndexArray(data.tetrahedra);
  var normals = data.normals4D ? new Float32Array(data.normals4D) : null;
  return new FW.Polytope(verts, tets, normals);
};

/**
 * Real-time Zero-GC 4D Dimensional Morphing system between two Polytopes.
 * Aligns both topologies on construction into a unified Polytope and interpolates
 * vertex coordinates and 4D tetrahedron normals in place.
 * @class
 * @param {FW.Polytope} polyA Source polytope (progress = 0)
 * @param {FW.Polytope} polyB Target polytope (progress = 1)
 * @param {Object} [options]
 */
FW.MorphPolytope4D = function MorphPolytope4D(polyA, polyB, options) {
  var opts = options || {};
  this.progress = opts.progress !== undefined ? opts.progress : 0;
  this.speed = opts.speed !== undefined ? opts.speed : 0;
  this.loop = !!opts.loop;
  this._dir = 1;

  var maxT = Math.max(polyA.tetraCount, polyB.tetraCount);
  var totalVerts = maxT * 4;
  this._srcA = new Float32Array(totalVerts * 4);
  this._srcB = new Float32Array(totalVerts * 4);
  var curVerts = new Float32Array(totalVerts * 4);
  var IndexArray = totalVerts > 65535 ? Uint32Array : Uint16Array;
  var tets = new IndexArray(maxT * 4);

  for (var t = 0; t < maxT; t++) {
    var ta = t % polyA.tetraCount;
    var tb = t % polyB.tetraCount;
    for (var k = 0; k < 4; k++) {
      var dstV = t * 4 + k;
      tets[dstV] = dstV;

      var ia = polyA.tetrahedra[ta * 4 + k] * 4;
      var ib = polyB.tetrahedra[tb * 4 + k] * 4;
      var o = dstV * 4;
      this._srcA[o] = polyA.vertices[ia];
      this._srcA[o + 1] = polyA.vertices[ia + 1];
      this._srcA[o + 2] = polyA.vertices[ia + 2];
      this._srcA[o + 3] = polyA.vertices[ia + 3];

      this._srcB[o] = polyB.vertices[ib];
      this._srcB[o + 1] = polyB.vertices[ib + 1];
      this._srcB[o + 2] = polyB.vertices[ib + 2];
      this._srcB[o + 3] = polyB.vertices[ib + 3];
    }
  }

  this.polytope = new FW.Polytope(curVerts, tets);
  this.setProgress(this.progress);
};

/**
 * Sets morph interpolation progress [0..1] in place (Zero-GC).
 * @param {number} t
 * @returns {FW.Polytope}
 */
FW.MorphPolytope4D.prototype.setProgress = function (t) {
  var k = t < 0 ? 0 : (t > 1 ? 1 : t);
  this.progress = k;
  var a = this._srcA;
  var b = this._srcB;
  var dst = this.polytope.vertices;
  var invK = 1 - k;
  for (var i = 0; i < dst.length; i++) {
    dst[i] = a[i] * invK + b[i] * k;
  }
  FW.Polytope.computeTetraNormalsInto(dst, this.polytope.tetrahedra, this.polytope.normals4D);
  this.polytope.recomputeBoundingRadius();
  return this.polytope;
};

/**
 * Advances automatic morph animation if speed > 0 (Zero-GC).
 * @param {number} dt
 * @returns {FW.Polytope}
 */
FW.MorphPolytope4D.prototype.update = function (dt) {
  if (this.speed === 0) return this.polytope;
  var next = this.progress + this.speed * this._dir * dt;
  if (this.loop) {
    if (next >= 1) { next = 1; this._dir = -1; }
    else if (next <= 0) { next = 0; this._dir = 1; }
  } else {
    if (next >= 1) next = 1;
    else if (next <= 0) next = 0;
  }
  return this.setProgress(next);
};

// ============================================================================
// 3. ZERO-GC HYPERPLANE SLICER, 4D PERSPECTIVE & NATIVE WEBGL RENDERER
// ============================================================================

/**
 * Zero-GC 4D hyperplane slicer and 4D perspective projector with automatic buffer growth.
 * Supports arbitrary tilted slice hyperplanes (via camera rotation/rotor) as well as
 * full 4D-to-3D perspective projection (`perspective4D`).
 * @class
 * @param {number} [maxTriangles=16384]
 */
FW.Slicer = function Slicer(maxTriangles) {
  this.maxTriangles = maxTriangles || 16384;
  // Per vertex stride: pos(3) + normal4D(4) + rimFactor(1) + deltaW(1) = 9 floats
  this.stride = 9;
  this.vertexBuffer = new Float32Array(this.maxTriangles * 3 * this.stride);
  this.vertexCount = 0;
  this.bufferResized = false;

  // Pre-allocated scratch buffers (Zero-GC)
  this._worldVerts = new Float32Array(4096 * 4);
  this._worldNormals = new Float32Array(4096 * 4);
  this._d = new Float32Array(4);
  this._above = new Uint8Array(4);
  this._below = new Uint8Array(4);
  this._pts = new Float32Array(4 * 3);
  this._idxs = new Int32Array(4);
  this._pairs = new Uint8Array(8);
  this._defaultSliceNormal = new FW.Vector4(0, 0, 0, 1);
  this._defaultCamPos = new FW.Vector4(0, 0, 0, 0);
  this._projVerts = new Float32Array(4 * 3);
};

/**
 * Ensures scratch buffers can hold the polytope's vertices and tetrahedra.
 * @private
 */
FW.Slicer.prototype._ensureCapacity = function (vCount, tCount) {
  if (vCount * 4 > this._worldVerts.length) {
    this._worldVerts = new Float32Array(vCount * 4);
  }
  if (tCount * 4 > this._worldNormals.length) {
    this._worldNormals = new Float32Array(tCount * 4);
  }
};

/**
 * Automatically doubles vertexBuffer capacity when neededTriangles exceeds maxTriangles.
 * Sets this.bufferResized = true so Renderer4D can expand the GPU VBO.
 * @param {number} neededTriangles
 * @private
 */
FW.Slicer.prototype._ensureTriangleCapacity = function (neededTriangles) {
  if (neededTriangles <= this.maxTriangles) return;
  var newMax = this.maxTriangles;
  while (newMax < neededTriangles) {
    newMax *= 2;
  }
  var newBuffer = new Float32Array(newMax * 3 * this.stride);
  newBuffer.set(this.vertexBuffer.subarray(0, this.vertexCount * this.stride));
  this.vertexBuffer = newBuffer;
  this.maxTriangles = newMax;
  this.bufferResized = true;
};

/**
 * Resets the vertex counter before slicing a new batch/object.
 */
FW.Slicer.prototype.begin = function () {
  this.vertexCount = 0;
};

/**
 * Slices (or 4D-perspective-projects) a polytope transformed by rotMatrix, position, and scale.
 * Backwards-compatible with v3.0.0 numeric `wCamera`, and also accepts a `FW.Camera4D` instance
 * to support tilted 4D slice hyperplanes and `perspective4D` mode.
 * @param {FW.Polytope} polytope
 * @param {FW.Matrix4D} rotMatrix 4x4 rotation matrix
 * @param {FW.Vector4} position 4D world position
 * @param {FW.Vector4} scale 4D scale
 * @param {number|FW.Camera4D} wCameraOrCamera Camera W-slice coordinate or Camera4D instance
 * @returns {number} Number of vertices generated for this polytope
 */
FW.Slicer.prototype.slicePolytope = function (polytope, rotMatrix, position, scale, wCameraOrCamera) {
  var sx = scale.x, sy = scale.y, sz = scale.z, sw = scale.w;
  var px = position.x, py = position.y, pz = position.z, pw = position.w;
  var maxScale = Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz), Math.abs(sw));

  var isCam = typeof wCameraOrCamera === 'object' && wCameraOrCamera !== null;
  var cam = isCam ? wCameraOrCamera : null;
  var projMode = cam ? cam.projectionMode : 'slice';
  var camPos = cam ? cam.getEffectivePosition() : this._defaultCamPos.set(0, 0, 0, wCameraOrCamera);
  var sliceN = cam ? cam.getSliceNormal() : this._defaultSliceNormal;
  var nxS = sliceN.x, nyS = sliceN.y, nzS = sliceN.z, nwS = sliceN.w;

  // Signed hyperplane distance from object center to camera's tilted hyperplane
  var centerDeltaW = (px - camPos.x) * nxS + (py - camPos.y) * nyS + (pz - camPos.z) * nzS + (pw - camPos.w) * nwS;

  if (projMode !== 'perspective4D') {
    if (Math.abs(centerDeltaW) > polytope.boundingRadius4D * maxScale) {
      return 0;
    }
  }

  var vCount = polytope.vertexCount;
  var tCount = polytope.tetraCount;
  this._ensureCapacity(vCount, tCount);

  var srcV = polytope.vertices;
  var dstV = this._worldVerts;
  var m = rotMatrix.elements;

  for (var i = 0; i < vCount; i++) {
    var o = i * 4;
    var x = srcV[o] * sx;
    var y = srcV[o + 1] * sy;
    var z = srcV[o + 2] * sz;
    var w = srcV[o + 3] * sw;
    dstV[o]     = m[0] * x + m[4] * y + m[8] * z  + m[12] * w + px;
    dstV[o + 1] = m[1] * x + m[5] * y + m[9] * z  + m[13] * w + py;
    dstV[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14] * w + pz;
    dstV[o + 3] = m[3] * x + m[7] * y + m[11] * z + m[15] * w + pw;
  }

  var srcN = polytope.normals4D;
  var dstN = this._worldNormals;
  for (var ni = 0; ni < tCount; ni++) {
    var no = ni * 4;
    var nx = srcN[no], ny = srcN[no + 1], nz = srcN[no + 2], nw = srcN[no + 3];
    dstN[no]     = m[0] * nx + m[4] * ny + m[8] * nz  + m[12] * nw;
    dstN[no + 1] = m[1] * nx + m[5] * ny + m[9] * nz  + m[13] * nw;
    dstN[no + 2] = m[2] * nx + m[6] * ny + m[10] * nz + m[14] * nw;
    dstN[no + 3] = m[3] * nx + m[7] * ny + m[11] * nz + m[15] * nw;
  }

  if (projMode === 'perspective4D') {
    return this._projectPerspective4D(polytope, cam, camPos, sliceN, centerDeltaW);
  }

  var tets = polytope.tetrahedra;
  var out = this.vertexBuffer;
  var startVert = this.vertexCount;
  var cpx = camPos.x, cpy = camPos.y, cpz = camPos.z, cpw = camPos.w;

  var d = this._d;
  var above = this._above;
  var below = this._below;
  var pts = this._pts;
  var idxs = this._idxs;
  var pairs = this._pairs;

  for (var t = 0; t < tCount; t++) {
    var to = t * 4;
    var idx0 = tets[to] * 4;
    var idx1 = tets[to + 1] * 4;
    var idx2 = tets[to + 2] * 4;
    var idx3 = tets[to + 3] * 4;

    d[0] = (dstV[idx0] - cpx) * nxS + (dstV[idx0 + 1] - cpy) * nyS + (dstV[idx0 + 2] - cpz) * nzS + (dstV[idx0 + 3] - cpw) * nwS;
    d[1] = (dstV[idx1] - cpx) * nxS + (dstV[idx1 + 1] - cpy) * nyS + (dstV[idx1 + 2] - cpz) * nzS + (dstV[idx1 + 3] - cpw) * nwS;
    d[2] = (dstV[idx2] - cpx) * nxS + (dstV[idx2 + 1] - cpy) * nyS + (dstV[idx2 + 2] - cpz) * nzS + (dstV[idx2 + 3] - cpw) * nwS;
    d[3] = (dstV[idx3] - cpx) * nxS + (dstV[idx3 + 1] - cpy) * nyS + (dstV[idx3 + 2] - cpz) * nzS + (dstV[idx3 + 3] - cpw) * nwS;

    var aCount = 0;
    var bCount = 0;
    for (var k = 0; k < 4; k++) {
      if (d[k] >= 0) {
        above[aCount++] = k;
      } else {
        below[bCount++] = k;
      }
    }

    if (aCount === 0 || bCount === 0) continue;

    var nOff = t * 4;
    var wnx = dstN[nOff], wny = dstN[nOff + 1], wnz = dstN[nOff + 2], wnw = dstN[nOff + 3];
    idxs[0] = idx0;
    idxs[1] = idx1;
    idxs[2] = idx2;
    idxs[3] = idx3;

    if (aCount === 1 || bCount === 1) {
      this._ensureTriangleCapacity((this.vertexCount / 3) + 1);
      out = this.vertexBuffer;

      var solo = aCount === 1 ? above[0] : below[0];
      var others = aCount === 1 ? below : above;
      var sIdx = idxs[solo];
      var dSolo = d[solo];

      for (var p = 0; p < 3; p++) {
        var oCorner = others[p];
        var oIdx = idxs[oCorner];
        var dw = dSolo - d[oCorner];
        var frac = Math.abs(dw) < 1e-6 ? 0.5 : dSolo / dw;
        pts[p * 3]     = dstV[sIdx]     + (dstV[oIdx]     - dstV[sIdx])     * frac;
        pts[p * 3 + 1] = dstV[sIdx + 1] + (dstV[oIdx + 1] - dstV[sIdx + 1]) * frac;
        pts[p * 3 + 2] = dstV[sIdx + 2] + (dstV[oIdx + 2] - dstV[sIdx + 2]) * frac;
      }

      this._emitTriangle(
        pts[0], pts[1], pts[2],
        pts[3], pts[4], pts[5],
        pts[6], pts[7], pts[8],
        wnx, wny, wnz, wnw, centerDeltaW, out
      );
    } else {
      this._ensureTriangleCapacity((this.vertexCount / 3) + 2);
      out = this.vertexBuffer;

      var a0 = above[0], a1 = above[1];
      var b0 = below[0], b1 = below[1];
      pairs[0] = a0; pairs[1] = b0;
      pairs[2] = a0; pairs[3] = b1;
      pairs[4] = a1; pairs[5] = b1;
      pairs[6] = a1; pairs[7] = b0;

      for (var q = 0; q < 4; q++) {
        var cA = pairs[q * 2];
        var cB = pairs[q * 2 + 1];
        var iA = idxs[cA];
        var iB = idxs[cB];
        var dw2 = d[cA] - d[cB];
        var frac2 = Math.abs(dw2) < 1e-6 ? 0.5 : d[cA] / dw2;
        pts[q * 3]     = dstV[iA]     + (dstV[iB]     - dstV[iA])     * frac2;
        pts[q * 3 + 1] = dstV[iA + 1] + (dstV[iB + 1] - dstV[iA + 1]) * frac2;
        pts[q * 3 + 2] = dstV[iA + 2] + (dstV[iB + 2] - dstV[iA + 2]) * frac2;
      }

      this._emitTriangle(
        pts[0], pts[1], pts[2],
        pts[3], pts[4], pts[5],
        pts[6], pts[7], pts[8],
        wnx, wny, wnz, wnw, centerDeltaW, out
      );
      this._emitTriangle(
        pts[0], pts[1], pts[2],
        pts[6], pts[7], pts[8],
        pts[9], pts[10], pts[11],
        wnx, wny, wnz, wnw, centerDeltaW, out
      );
    }
  }

  return this.vertexCount - startVert;
};

/**
 * Projects all tetrahedral faces from 4D into 3D using W-axis perspective (`wFocalLength`).
 * Zero-GC implementation using pre-allocated buffers.
 * @private
 */
FW.Slicer.prototype._projectPerspective4D = function (polytope, cam, camPos, sliceN, centerDeltaW) {
  var tCount = polytope.tetraCount;
  var tets = polytope.tetrahedra;
  var dstV = this._worldVerts;
  var dstN = this._worldNormals;
  var focal = Math.max(0.25, cam.wFocalLength || 3.5);
  var startVert = this.vertexCount;
  var nxS = sliceN.x, nyS = sliceN.y, nzS = sliceN.z, nwS = sliceN.w;
  var cpx = camPos.x, cpy = camPos.y, cpz = camPos.z, cpw = camPos.w;
  var pv = this._projVerts;
  var d = this._d;

  this._ensureTriangleCapacity((this.vertexCount / 3) + tCount * 4);
  var out = this.vertexBuffer;

  for (var t = 0; t < tCount; t++) {
    var to = t * 4;
    var nOff = t * 4;
    var wnx = dstN[nOff], wny = dstN[nOff + 1], wnz = dstN[nOff + 2], wnw = dstN[nOff + 3];

    var behind = false;
    for (var k = 0; k < 4; k++) {
      var vi = tets[to + k] * 4;
      var vx = dstV[vi], vy = dstV[vi + 1], vz = dstV[vi + 2], vw = dstV[vi + 3];
      var dw = (vx - cpx) * nxS + (vy - cpy) * nyS + (vz - cpz) * nzS + (vw - cpw) * nwS;
      var denom = focal + dw;
      if (denom <= 0.15) {
        behind = true;
        break;
      }
      var persp = focal / denom;
      d[k] = dw;
      pv[k * 3]     = cpx + (vx - cpx) * persp;
      pv[k * 3 + 1] = cpy + (vy - cpy) * persp;
      pv[k * 3 + 2] = cpz + (vz - cpz) * persp;
    }
    if (behind) continue;

    var avgW = (d[0] + d[1] + d[2] + d[3]) * 0.25 + (centerDeltaW * 0.0);
    // Emit the 4 triangular faces of the tetrahedron
    this._emitTriangle(pv[0], pv[1], pv[2], pv[3], pv[4], pv[5], pv[6], pv[7], pv[8], wnx, wny, wnz, wnw, avgW, out);
    this._emitTriangle(pv[0], pv[1], pv[2], pv[3], pv[4], pv[5], pv[9], pv[10], pv[11], wnx, wny, wnz, wnw, avgW, out);
    this._emitTriangle(pv[0], pv[1], pv[2], pv[6], pv[7], pv[8], pv[9], pv[10], pv[11], wnx, wny, wnz, wnw, avgW, out);
    this._emitTriangle(pv[3], pv[4], pv[5], pv[6], pv[7], pv[8], pv[9], pv[10], pv[11], wnx, wny, wnz, wnw, avgW, out);
  }

  return this.vertexCount - startVert;
};

/**
 * Emits a single triangle with 4D normal and rim/barycentric metadata into out.
 * @private
 */
FW.Slicer.prototype._emitTriangle = function (
  x0, y0, z0, x1, y1, z1, x2, y2, z2,
  nx, ny, nz, nw, deltaW, out
) {
  var ux = x1 - x0, uy = y1 - y0, uz = z1 - z0;
  var vx = x2 - x0, vy = y2 - y0, vz = z2 - z0;
  var cx = uy * vz - uz * vy;
  var cy = uz * vx - ux * vz;
  var cz = ux * vy - uy * vx;

  if (cx * nx + cy * ny + cz * nz < 0) {
    var tx = x1, ty = y1, tz = z1;
    x1 = x2; y1 = y2; z1 = z2;
    x2 = tx; y2 = ty; z2 = tz;
  }

  var base = this.vertexCount * this.stride;
  out[base] = x0; out[base + 1] = y0; out[base + 2] = z0;
  out[base + 3] = nx; out[base + 4] = ny; out[base + 5] = nz; out[base + 6] = nw;
  out[base + 7] = 1.0; out[base + 8] = deltaW;

  out[base + 9] = x1; out[base + 10] = y1; out[base + 11] = z1;
  out[base + 12] = nx; out[base + 13] = ny; out[base + 14] = nz; out[base + 15] = nw;
  out[base + 16] = 0.0; out[base + 17] = deltaW;

  out[base + 18] = x2; out[base + 19] = y2; out[base + 20] = z2;
  out[base + 21] = nx; out[base + 22] = ny; out[base + 23] = nz; out[base + 24] = nw;
  out[base + 25] = 0.5; out[base + 26] = deltaW;

  this.vertexCount += 3;
};

/**
 * 4D spectral material parameters for GLSL rendering, including W-Ghost hologram and W-Shadow settings.
 * @class
 * @param {Object} [options]
 */
FW.Material4D = function Material4D(options) {
  var opts = options || {};
  this.baseColor = opts.baseColor ? opts.baseColor.slice() : [0.35, 0.72, 1.0];
  this.coolColor = opts.coolColor ? opts.coolColor.slice() : [0.1, 0.55, 1.0];
  this.warmColor = opts.warmColor ? opts.warmColor.slice() : [1.0, 0.35, 0.65];
  this.rimColor = opts.rimColor ? opts.rimColor.slice() : [0.6, 0.95, 1.0];
  this.rimPower = opts.rimPower !== undefined ? opts.rimPower : 2.2;
  this.rimIntensity = opts.rimIntensity !== undefined ? opts.rimIntensity : 1.35;
  this.wRange = opts.wRange !== undefined ? opts.wRange : 2.5;
  this.opacity = opts.opacity !== undefined ? opts.opacity : 0.92;
  this.ambient = opts.ambient !== undefined ? opts.ambient : 0.25;
  this.ghostRange = opts.ghostRange !== undefined ? opts.ghostRange : 0.0;
  this.ghostOpacity = opts.ghostOpacity !== undefined ? opts.ghostOpacity : 0.18;
  this.castWShadow = opts.castWShadow !== undefined ? opts.castWShadow : true;
};

/**
 * Native WebGL 1.0/2.0 4D Renderer.
 * Compiles GLSL spectral shaders, performs opaque/transparent two-pass sorting,
 * W-Ghost projection, W-Shadow hyperplane projection, W-Sonar, W-Echo, dynamic VBO resizing,
 * and WebGL context lost/restored handling.
 * @class
 * @param {HTMLCanvasElement} canvas
 * @param {Object} [options]
 */
FW.Renderer4D = function Renderer4D(canvas, options) {
  var opts = options || {};
  this.canvas = canvas;
  this._glOpts = {
    alpha: opts.alpha !== undefined ? opts.alpha : false,
    antialias: opts.antialias !== undefined ? opts.antialias : true,
    depth: true
  };
  this.gl = canvas.getContext('webgl2', this._glOpts) ||
            canvas.getContext('webgl', this._glOpts) ||
            canvas.getContext('experimental-webgl', this._glOpts);

  if (!this.gl) {
    throw new Error('Fourworld.js: WebGL is not supported in this browser.');
  }

  this.clearColor = opts.clearColor || [0.03, 0.04, 0.08, 1.0];
  this.lightDir4D = opts.lightDir4D || new FW.Vector4(0.5, 0.8, 0.4, 0.35).normalize();
  this.slicer = new FW.Slicer(opts.maxTriangles || 16384);
  this.defaultMaterial = new FW.Material4D();
  this.wShadowRange = opts.wShadowRange !== undefined ? opts.wShadowRange : 4.5;
  this.wShadowOpacity = opts.wShadowOpacity !== undefined ? opts.wShadowOpacity : 0.22;
  this.contextLost = false;

  // Frame telemetry stats for DebugHUD4D
  this.stats = {
    triangles: 0,
    activeTetrahedra: 0,
    drawCalls: 0
  };

  // Pre-allocated sort & W-shadow scratch arrays (Zero-GC)
  this._transparentList = [];
  this._transparentDistSq = new Float32Array(256);
  this._shadowVerts = new Float32Array(4096 * 4);
  this._shadowMat = new FW.Material4D({
    baseColor: [0.04, 0.06, 0.12],
    coolColor: [0.02, 0.08, 0.18],
    warmColor: [0.14, 0.04, 0.12],
    rimColor: [0.22, 0.45, 0.72],
    rimIntensity: 0.45,
    ambient: 0.85,
    opacity: 0.22
  });

  this._initShaders();
  this._initBuffers();
  this._bindContextEvents();
  this.setSize(canvas.width || 800, canvas.height || 600);
};

FW.EventEmitter.mixin(FW.Renderer4D);

FW.Renderer4D.prototype._bindContextEvents = function () {
  if (!this.canvas || !this.canvas.addEventListener) return;
  var self = this;
  this._onContextLost = function (e) {
    if (e && e.preventDefault) e.preventDefault();
    self.contextLost = true;
    self.emit('contextlost', e);
  };
  this._onContextRestored = function (e) {
    self.contextLost = false;
    self._initShaders();
    self._initBuffers();
    self.setSize(self.canvas.width || 800, self.canvas.height || 600);
    self.emit('contextrestored', e);
  };
  this.canvas.addEventListener('webglcontextlost', this._onContextLost, false);
  this.canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);
};

FW.Renderer4D.prototype._compileShader = function (type, src) {
  var gl = this.gl;
  var shader = gl.createShader(type);
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    var err = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error('Fourworld.js Shader Compile Error: ' + err);
  }
  return shader;
};

FW.Renderer4D.prototype._createProgram = function (vsSrc, fsSrc) {
  var gl = this.gl;
  var vs = this._compileShader(gl.VERTEX_SHADER, vsSrc);
  var fs = this._compileShader(gl.FRAGMENT_SHADER, fsSrc);
  var prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    var err = gl.getProgramInfoLog(prog);
    throw new Error('Fourworld.js Program Link Error: ' + err);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
};

FW.Renderer4D.prototype._initShaders = function () {
  var gl = this.gl;

  var meshVS = [
    'precision highp float;',
    'attribute vec3 aPosition;',
    'attribute vec4 aNormal4D;',
    'attribute float aEdgeFactor;',
    'attribute float aDeltaW;',
    'uniform mat4 uViewProj;',
    'varying vec3 vWorldPos;',
    'varying vec4 vNormal4D;',
    'varying float vEdgeFactor;',
    'varying float vDeltaW;',
    'void main() {',
    '  vWorldPos = aPosition;',
    '  vNormal4D = aNormal4D;',
    '  vEdgeFactor = aEdgeFactor;',
    '  vDeltaW = aDeltaW;',
    '  gl_Position = uViewProj * vec4(aPosition, 1.0);',
    '}'
  ].join('\n');

  var meshFS = [
    'precision highp float;',
    'varying vec3 vWorldPos;',
    'varying vec4 vNormal4D;',
    'varying float vEdgeFactor;',
    'varying float vDeltaW;',
    'uniform vec3 uCameraPos;',
    'uniform vec4 uLightDir4D;',
    'uniform vec3 uBaseColor;',
    'uniform vec3 uCoolColor;',
    'uniform vec3 uWarmColor;',
    'uniform vec3 uRimColor;',
    'uniform float uRimPower;',
    'uniform float uRimIntensity;',
    'uniform float uWRange;',
    'uniform float uOpacity;',
    'uniform float uAmbient;',
    'void main() {',
    '  vec4 n4 = normalize(vNormal4D);',
    '  vec4 l4 = normalize(uLightDir4D);',
    '  float diff4D = max(dot(n4, l4), 0.0);',
    '  float wNorm = clamp(vDeltaW / max(uWRange, 0.001), -1.0, 1.0);',
    '  vec3 spectral = wNorm < 0.0',
    '    ? mix(uBaseColor, uCoolColor, -wNorm)',
    '    : mix(uBaseColor, uWarmColor, wNorm);',
    '  vec3 viewDir = normalize(uCameraPos - vWorldPos);',
    '  vec3 n3 = normalize(n4.xyz + vec3(0.0001));',
    '  float fresnel = pow(1.0 - clamp(abs(dot(viewDir, n3)), 0.0, 1.0), uRimPower);',
    '  float sliceEdge = pow(abs(vEdgeFactor - 0.5) * 2.0, 3.0) * 0.45;',
    '  vec3 lit = spectral * (uAmbient + diff4D * (1.0 - uAmbient));',
    '  vec3 glow = uRimColor * (fresnel * uRimIntensity + sliceEdge);',
    '  gl_FragColor = vec4(lit + glow, uOpacity);',
    '}'
  ].join('\n');

  this.meshProgram = this._createProgram(meshVS, meshFS);
  this.meshLoc = {
    aPosition: gl.getAttribLocation(this.meshProgram, 'aPosition'),
    aNormal4D: gl.getAttribLocation(this.meshProgram, 'aNormal4D'),
    aEdgeFactor: gl.getAttribLocation(this.meshProgram, 'aEdgeFactor'),
    aDeltaW: gl.getAttribLocation(this.meshProgram, 'aDeltaW'),
    uViewProj: gl.getUniformLocation(this.meshProgram, 'uViewProj'),
    uCameraPos: gl.getUniformLocation(this.meshProgram, 'uCameraPos'),
    uLightDir4D: gl.getUniformLocation(this.meshProgram, 'uLightDir4D'),
    uBaseColor: gl.getUniformLocation(this.meshProgram, 'uBaseColor'),
    uCoolColor: gl.getUniformLocation(this.meshProgram, 'uCoolColor'),
    uWarmColor: gl.getUniformLocation(this.meshProgram, 'uWarmColor'),
    uRimColor: gl.getUniformLocation(this.meshProgram, 'uRimColor'),
    uRimPower: gl.getUniformLocation(this.meshProgram, 'uRimPower'),
    uRimIntensity: gl.getUniformLocation(this.meshProgram, 'uRimIntensity'),
    uWRange: gl.getUniformLocation(this.meshProgram, 'uWRange'),
    uOpacity: gl.getUniformLocation(this.meshProgram, 'uOpacity'),
    uAmbient: gl.getUniformLocation(this.meshProgram, 'uAmbient')
  };

  var lineVS = [
    'precision highp float;',
    'attribute vec3 aPosition;',
    'attribute vec4 aColor;',
    'uniform mat4 uViewProj;',
    'varying vec4 vColor;',
    'void main() {',
    '  vColor = aColor;',
    '  gl_Position = uViewProj * vec4(aPosition, 1.0);',
    '}'
  ].join('\n');

  var lineFS = [
    'precision highp float;',
    'varying vec4 vColor;',
    'void main() {',
    '  gl_FragColor = vColor;',
    '}'
  ].join('\n');

  this.lineProgram = this._createProgram(lineVS, lineFS);
  this.lineLoc = {
    aPosition: gl.getAttribLocation(this.lineProgram, 'aPosition'),
    aColor: gl.getAttribLocation(this.lineProgram, 'aColor'),
    uViewProj: gl.getUniformLocation(this.lineProgram, 'uViewProj')
  };

  var pointVS = [
    'precision highp float;',
    'attribute vec3 aPosition;',
    'attribute vec4 aColor;',
    'attribute float aSize;',
    'uniform mat4 uViewProj;',
    'uniform float uViewportHeight;',
    'varying vec4 vColor;',
    'void main() {',
    '  vColor = aColor;',
    '  vec4 clip = uViewProj * vec4(aPosition, 1.0);',
    '  gl_Position = clip;',
    '  gl_PointSize = clamp((aSize * uViewportHeight) / max(clip.w, 0.1), 1.0, 96.0);',
    '}'
  ].join('\n');

  var pointFS = [
    'precision highp float;',
    'varying vec4 vColor;',
    'void main() {',
    '  vec2 c = gl_PointCoord * 2.0 - 1.0;',
    '  float r2 = dot(c, c);',
    '  if (r2 > 1.0) discard;',
    '  float falloff = pow(1.0 - r2, 2.0);',
    '  gl_FragColor = vec4(vColor.rgb, vColor.a * falloff);',
    '}'
  ].join('\n');

  this.pointProgram = this._createProgram(pointVS, pointFS);
  this.pointLoc = {
    aPosition: gl.getAttribLocation(this.pointProgram, 'aPosition'),
    aColor: gl.getAttribLocation(this.pointProgram, 'aColor'),
    aSize: gl.getAttribLocation(this.pointProgram, 'aSize'),
    uViewProj: gl.getUniformLocation(this.pointProgram, 'uViewProj'),
    uViewportHeight: gl.getUniformLocation(this.pointProgram, 'uViewportHeight')
  };
};

FW.Renderer4D.prototype._initBuffers = function () {
  var gl = this.gl;
  this.meshVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, this.meshVBO);
  gl.bufferData(gl.ARRAY_BUFFER, this.slicer.vertexBuffer.byteLength, gl.DYNAMIC_DRAW);

  this.lineVBO = gl.createBuffer();
  this.pointVBO = gl.createBuffer();
};

/**
 * Resizes the WebGL canvas and updates viewport.
 * @param {number} width
 * @param {number} height
 */
FW.Renderer4D.prototype.setSize = function (width, height) {
  var w = Math.max(1, Math.floor(width));
  var h = Math.max(1, Math.floor(height));
  this.canvas.width = w;
  this.canvas.height = h;
  if (!this.contextLost && this.gl) {
    this.gl.viewport(0, 0, w, h);
  }
};

/**
 * Clears color and depth buffers and resets per-frame render telemetry.
 */
FW.Renderer4D.prototype.clear = function () {
  if (this.contextLost) return;
  var gl = this.gl;
  var c = this.clearColor;
  gl.clearColor(c[0], c[1], c[2], c[3]);
  gl.enable(gl.DEPTH_TEST);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  this.stats.triangles = 0;
  this.stats.activeTetrahedra = 0;
  this.stats.drawCalls = 0;
};

/**
 * Draws a 4D Grid4D using gl.LINES.
 * @param {FW.Grid4D} grid
 * @param {FW.Camera4D} camera
 */
FW.Renderer4D.prototype.renderGrid = function (grid, camera) {
  if (this.contextLost) return;
  var gl = this.gl;
  var vertCount = grid.build(camera.w);
  if (vertCount === 0) return;

  var vp = camera.getViewProjectionMatrix();
  gl.useProgram(this.lineProgram);
  gl.uniformMatrix4fv(this.lineLoc.uViewProj, false, vp.elements);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVBO);
  gl.bufferData(gl.ARRAY_BUFFER, grid.buffer.subarray(0, vertCount * 7), gl.DYNAMIC_DRAW);

  var stride = 7 * 4;
  gl.enableVertexAttribArray(this.lineLoc.aPosition);
  gl.vertexAttribPointer(this.lineLoc.aPosition, 3, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(this.lineLoc.aColor);
  gl.vertexAttribPointer(this.lineLoc.aColor, 4, gl.FLOAT, false, stride, 3 * 4);

  gl.drawArrays(gl.LINES, 0, vertCount);
  this.stats.drawCalls++;
};

/**
 * Draws colored 3D line segments (stride 7: x,y,z,r,g,b,a) using lineProgram.
 * @param {Float32Array} buffer
 * @param {number} vertCount
 * @param {FW.Camera4D} camera
 * @param {boolean} [additive=false]
 */
FW.Renderer4D.prototype.renderLines = function (buffer, vertCount, camera, additive) {
  if (this.contextLost || vertCount <= 0) return;
  var gl = this.gl;
  var vp = camera.getViewProjectionMatrix();
  gl.useProgram(this.lineProgram);
  gl.uniformMatrix4fv(this.lineLoc.uViewProj, false, vp.elements);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);

  gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVBO);
  gl.bufferData(gl.ARRAY_BUFFER, buffer.subarray(0, vertCount * 7), gl.DYNAMIC_DRAW);

  var stride = 7 * 4;
  gl.enableVertexAttribArray(this.lineLoc.aPosition);
  gl.vertexAttribPointer(this.lineLoc.aPosition, 3, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(this.lineLoc.aColor);
  gl.vertexAttribPointer(this.lineLoc.aColor, 4, gl.FLOAT, false, stride, 3 * 4);

  gl.drawArrays(gl.LINES, 0, vertCount);
  gl.depthMask(true);
  this.stats.drawCalls++;
};

/**
 * Uploads material uniforms and draws sliced vertices from slicer.vertexBuffer.
 * Handles dynamic VBO expansion when slicer.bufferResized is true.
 * @private
 */
FW.Renderer4D.prototype._drawSlicedMesh = function (mat, vertCount, opacity) {
  var gl = this.gl;
  var floatStride = this.slicer.stride;

  if (this.slicer.bufferResized) {
    gl.bufferData(gl.ARRAY_BUFFER, this.slicer.vertexBuffer.byteLength, gl.DYNAMIC_DRAW);
    this.slicer.bufferResized = false;
  }

  gl.uniform3fv(this.meshLoc.uBaseColor, mat.baseColor);
  gl.uniform3fv(this.meshLoc.uCoolColor, mat.coolColor);
  gl.uniform3fv(this.meshLoc.uWarmColor, mat.warmColor);
  gl.uniform3fv(this.meshLoc.uRimColor, mat.rimColor);
  gl.uniform1f(this.meshLoc.uRimPower, mat.rimPower);
  gl.uniform1f(this.meshLoc.uRimIntensity, mat.rimIntensity);
  gl.uniform1f(this.meshLoc.uWRange, mat.wRange);
  gl.uniform1f(this.meshLoc.uOpacity, opacity);
  gl.uniform1f(this.meshLoc.uAmbient, mat.ambient);

  gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.slicer.vertexBuffer.subarray(0, vertCount * floatStride));
  gl.drawArrays(gl.TRIANGLES, 0, vertCount);
  this.stats.triangles += (vertCount / 3) | 0;
  this.stats.drawCalls++;
};

/**
 * Slices and renders a list of 4D objects (Entity4D / Mesh4D) in two passes:
 * Pass 1: Opaque objects (opacity >= 0.999) with depthMask(true).
 * Pass 2: Transparent objects (opacity < 0.999) and W-Ghost projections sorted back-to-front with depthMask(false).
 * @param {Array} objects
 * @param {FW.Camera4D} camera
 */
FW.Renderer4D.prototype.renderObjects = function (objects, camera) {
  if (this.contextLost) return;
  var gl = this.gl;
  var vp = camera.getViewProjectionMatrix();
  var camPos = camera.getEffectivePosition();

  gl.useProgram(this.meshProgram);
  gl.uniformMatrix4fv(this.meshLoc.uViewProj, false, vp.elements);
  gl.uniform3f(this.meshLoc.uCameraPos, camPos.x, camPos.y, camPos.z);
  gl.uniform4f(
    this.meshLoc.uLightDir4D,
    this.lightDir4D.x, this.lightDir4D.y, this.lightDir4D.z, this.lightDir4D.w
  );

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  var floatStride = this.slicer.stride;
  var byteStride = floatStride * 4;

  gl.bindBuffer(gl.ARRAY_BUFFER, this.meshVBO);
  gl.enableVertexAttribArray(this.meshLoc.aPosition);
  gl.vertexAttribPointer(this.meshLoc.aPosition, 3, gl.FLOAT, false, byteStride, 0);
  gl.enableVertexAttribArray(this.meshLoc.aNormal4D);
  gl.vertexAttribPointer(this.meshLoc.aNormal4D, 4, gl.FLOAT, false, byteStride, 3 * 4);
  gl.enableVertexAttribArray(this.meshLoc.aEdgeFactor);
  gl.vertexAttribPointer(this.meshLoc.aEdgeFactor, 1, gl.FLOAT, false, byteStride, 7 * 4);
  gl.enableVertexAttribArray(this.meshLoc.aDeltaW);
  gl.vertexAttribPointer(this.meshLoc.aDeltaW, 1, gl.FLOAT, false, byteStride, 8 * 4);

  var transList = this._transparentList;
  transList.length = 0;

  // Pass 1: Opaque objects (material.opacity >= 0.999)
  gl.depthMask(true);
  for (var i = 0; i < objects.length; i++) {
    var obj = objects[i];
    if (!obj.visible || !obj.polytope) continue;

    this.stats.activeTetrahedra += obj.polytope.tetraCount;
    var mat = obj.material || this.defaultMaterial;
    if (mat.opacity < 0.999) {
      transList.push(obj);
      continue;
    }

    this.slicer.begin();
    var rotMat = obj.getRotationMatrix();
    var vertCount = this.slicer.slicePolytope(
      obj.polytope, rotMat, obj.position, obj.scale, camera
    );

    if (vertCount > 0) {
      this._drawSlicedMesh(mat, vertCount, mat.opacity);
    } else if (mat.ghostRange > 0 && Math.abs(obj.position.w - camPos.w) <= mat.ghostRange) {
      transList.push(obj);
    }
  }

  // Pass 2: Transparent & W-Ghost objects sorted back-to-front by 3D squared distance
  var tCount = transList.length;
  if (tCount > 0) {
    if (tCount > this._transparentDistSq.length) {
      var newCap = this._transparentDistSq.length;
      while (newCap < tCount) newCap *= 2;
      this._transparentDistSq = new Float32Array(newCap);
    }
    var distSqArr = this._transparentDistSq;
    for (var ti = 0; ti < tCount; ti++) {
      var to = transList[ti];
      var dx = to.position.x - camPos.x;
      var dy = to.position.y - camPos.y;
      var dz = to.position.z - camPos.z;
      distSqArr[ti] = dx * dx + dy * dy + dz * dz;
    }

    for (var si = 1; si < tCount; si++) {
      var keyObj = transList[si];
      var keyDist = distSqArr[si];
      var sj = si - 1;
      while (sj >= 0 && distSqArr[sj] < keyDist) {
        transList[sj + 1] = transList[sj];
        distSqArr[sj + 1] = distSqArr[sj];
        sj--;
      }
      transList[sj + 1] = keyObj;
      distSqArr[sj + 1] = keyDist;
    }

    gl.depthMask(false);
    for (var j = 0; j < tCount; j++) {
      var tObj = transList[j];
      var tMat = tObj.material || this.defaultMaterial;

      this.slicer.begin();
      var tRotMat = tObj.getRotationMatrix();
      var tVertCount = this.slicer.slicePolytope(
        tObj.polytope, tRotMat, tObj.position, tObj.scale, camera
      );
      var effectiveOpacity = tMat.opacity;

      if (tVertCount === 0) {
        var rawDeltaW = tObj.position.w - camPos.w;
        var absDeltaW = Math.abs(rawDeltaW);
        if (tMat.ghostRange > 0 && absDeltaW <= tMat.ghostRange) {
          var origW = tObj.position.w;
          tObj.position.w = camPos.w;
          tVertCount = this.slicer.slicePolytope(
            tObj.polytope, tRotMat, tObj.position, tObj.scale, camera
          );
          tObj.position.w = origW;

          if (tVertCount > 0) {
            var vBuf = this.slicer.vertexBuffer;
            for (var vi = 0; vi < tVertCount; vi++) {
              vBuf[vi * floatStride + 8] = rawDeltaW;
            }
            effectiveOpacity = tMat.ghostOpacity * (1.0 - absDeltaW / tMat.ghostRange);
          }
        }
      }

      if (tVertCount > 0 && effectiveOpacity > 0.0001) {
        this._drawSlicedMesh(tMat, tVertCount, effectiveOpacity);
      }
    }
    gl.depthMask(true);
  }
};

/**
 * Projects 4D shadows (W-Shadow) of objects floating in other W-coordinates onto the current
 * camera W-hyperplane along `renderer.lightDir4D` (Zero-GC).
 * @param {FW.Entity4D[]} objects
 * @param {FW.Camera4D} camera
 */
FW.Renderer4D.prototype.renderWShadows = function (objects, camera) {
  if (this.contextLost || camera.projectionMode === 'perspective4D') return;
  var lx = this.lightDir4D.x;
  var ly = this.lightDir4D.y;
  var lz = this.lightDir4D.z;
  var lw = this.lightDir4D.w;
  var safeLw = Math.abs(lw) < 0.08 ? (lw >= 0 ? 0.08 : -0.08) : lw;

  var gl = this.gl;
  var vp = camera.getViewProjectionMatrix();
  var camPos = camera.getEffectivePosition();
  var sliceN = camera.getSliceNormal();
  var nxS = sliceN.x, nyS = sliceN.y, nzS = sliceN.z, nwS = sliceN.w;
  var denomLight = lx * nxS + ly * nyS + lz * nzS + safeLw * nwS;
  if (Math.abs(denomLight) < 0.05) denomLight = denomLight >= 0 ? 0.05 : -0.05;

  gl.useProgram(this.meshProgram);
  gl.uniformMatrix4fv(this.meshLoc.uViewProj, false, vp.elements);
  gl.uniform3f(this.meshLoc.uCameraPos, camPos.x, camPos.y, camPos.z);
  gl.uniform4f(this.meshLoc.uLightDir4D, lx, ly, lz, lw);

  var floatStride = this.slicer.stride;
  var byteStride = floatStride * 4;
  gl.bindBuffer(gl.ARRAY_BUFFER, this.meshVBO);
  gl.enableVertexAttribArray(this.meshLoc.aPosition);
  gl.vertexAttribPointer(this.meshLoc.aPosition, 3, gl.FLOAT, false, byteStride, 0);
  gl.enableVertexAttribArray(this.meshLoc.aNormal4D);
  gl.vertexAttribPointer(this.meshLoc.aNormal4D, 4, gl.FLOAT, false, byteStride, 3 * 4);
  gl.enableVertexAttribArray(this.meshLoc.aEdgeFactor);
  gl.vertexAttribPointer(this.meshLoc.aEdgeFactor, 1, gl.FLOAT, false, byteStride, 7 * 4);
  gl.enableVertexAttribArray(this.meshLoc.aDeltaW);
  gl.vertexAttribPointer(this.meshLoc.aDeltaW, 1, gl.FLOAT, false, byteStride, 8 * 4);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);

  for (var i = 0; i < objects.length; i++) {
    var obj = objects[i];
    if (!obj.visible || !obj.polytope) continue;
    var mat = obj.material || this.defaultMaterial;
    if (!mat.castWShadow) continue;

    var dwObj = (obj.position.x - camPos.x) * nxS + (obj.position.y - camPos.y) * nyS +
                (obj.position.z - camPos.z) * nzS + (obj.position.w - camPos.w) * nwS;
    var absDW = Math.abs(dwObj);
    var maxScale = Math.max(Math.abs(obj.scale.x), Math.abs(obj.scale.y), Math.abs(obj.scale.z), Math.abs(obj.scale.w));
    var minThreshold = obj.polytope.boundingRadius4D * maxScale * 0.5;
    if (absDW <= minThreshold || absDW > this.wShadowRange) continue;

    // Project object center onto the active hyperplane along lightDir4D
    var tHit = -dwObj / denomLight;
    var savedX = obj.position.x, savedY = obj.position.y, savedZ = obj.position.z, savedW = obj.position.w;
    obj.position.x = savedX + lx * tHit;
    obj.position.y = savedY + ly * tHit;
    obj.position.z = savedZ + lz * tHit;
    obj.position.w = savedW + safeLw * tHit;

    this.slicer.begin();
    var vertCount = this.slicer.slicePolytope(
      obj.polytope, obj.getRotationMatrix(), obj.position, obj.scale, camera
    );

    obj.position.set(savedX, savedY, savedZ, savedW);

    if (vertCount > 0) {
      var vBuf = this.slicer.vertexBuffer;
      for (var vi = 0; vi < vertCount; vi++) {
        vBuf[vi * floatStride + 8] = dwObj;
      }
      var fade = 1.0 - (absDW / this.wShadowRange);
      this._drawSlicedMesh(this._shadowMat, vertCount, this.wShadowOpacity * fade);
    }
  }

  gl.depthMask(true);
};

/**
 * Renders a 4D Particles4D system using additive gl.POINTS.
 * @param {FW.Particles4D} particles
 * @param {FW.Camera4D} camera
 */
FW.Renderer4D.prototype.renderParticles = function (particles, camera) {
  if (this.contextLost) return;
  var gl = this.gl;
  var count = particles.buildRenderBuffer(camera.w);
  if (count === 0) return;

  var vp = camera.getViewProjectionMatrix();
  gl.useProgram(this.pointProgram);
  gl.uniformMatrix4fv(this.pointLoc.uViewProj, false, vp.elements);
  gl.uniform1f(this.pointLoc.uViewportHeight, this.canvas.height);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.depthMask(false);

  gl.bindBuffer(gl.ARRAY_BUFFER, this.pointVBO);
  gl.bufferData(gl.ARRAY_BUFFER, particles.renderBuffer.subarray(0, count * 8), gl.DYNAMIC_DRAW);

  var stride = 8 * 4;
  gl.enableVertexAttribArray(this.pointLoc.aPosition);
  gl.vertexAttribPointer(this.pointLoc.aPosition, 3, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(this.pointLoc.aColor);
  gl.vertexAttribPointer(this.pointLoc.aColor, 4, gl.FLOAT, false, stride, 3 * 4);
  gl.enableVertexAttribArray(this.pointLoc.aSize);
  gl.vertexAttribPointer(this.pointLoc.aSize, 1, gl.FLOAT, false, stride, 7 * 4);

  gl.drawArrays(gl.POINTS, 0, count);
  gl.depthMask(true);
  this.stats.drawCalls++;
};

/**
 * Releases all WebGL shaders, buffers, and event listeners.
 */
FW.Renderer4D.prototype.dispose = function () {
  if (this.canvas && this.canvas.removeEventListener) {
    this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
  }
  if (this.gl && !this.contextLost) {
    var gl = this.gl;
    if (this.meshProgram) gl.deleteProgram(this.meshProgram);
    if (this.lineProgram) gl.deleteProgram(this.lineProgram);
    if (this.pointProgram) gl.deleteProgram(this.pointProgram);
    if (this.meshVBO) gl.deleteBuffer(this.meshVBO);
    if (this.lineVBO) gl.deleteBuffer(this.lineVBO);
    if (this.pointVBO) gl.deleteBuffer(this.pointVBO);
  }
  this.meshProgram = null;
  this.lineProgram = null;
  this.pointProgram = null;
  this.meshVBO = null;
  this.lineVBO = null;
  this.pointVBO = null;
  this.removeAllListeners();
};

// ============================================================================
// 4. PURE 4D VISUAL & SPATIAL SYSTEMS (W-Sonar, W-Echo, Grid4D, Particles4D)
// ============================================================================

/**
 * W-Sonar: 4D Hypersphere Sonar System.
 * Emits expanding 4D hyperspherical waves (`pulse`) that reveal wireframe scanline contours
 * of objects located in other W-slices. Zero-GC pre-allocated wave and line buffers.
 * @class
 * @param {Object} [options]
 */
FW.WSonar4D = function WSonar4D(options) {
  var opts = options || {};
  this.maxWaves = opts.maxWaves || 16;
  this.bandWidth = opts.bandWidth !== undefined ? opts.bandWidth : 0.45;
  this.maxLineVertices = opts.maxLineVertices || 16384;
  this.lineBuffer = new Float32Array(this.maxLineVertices * 7);

  this._waves = new Array(this.maxWaves);
  for (var i = 0; i < this.maxWaves; i++) {
    this._waves[i] = {
      active: false,
      origin: new FW.Vector4(),
      radius: 0,
      speed: 4,
      maxRadius: 12,
      color: [0.2, 0.9, 1.0]
    };
  }
  this._cursor = 0;
  this._scratchVerts = new Float32Array(4096 * 4);
};

/**
 * Triggers an expanding 4D hyperspherical sonar pulse.
 * @param {FW.Vector4} origin 4D wave center
 * @param {number} [speed=6] Expansion speed (units/sec)
 * @param {number} [maxRadius=14] Maximum 4D radius
 * @param {number[]} [color=[0.2, 0.9, 1.0]] RGB color [0..1]
 */
FW.WSonar4D.prototype.pulse = function (origin, speed, maxRadius, color) {
  var w = this._waves[this._cursor];
  this._cursor = (this._cursor + 1) % this.maxWaves;
  w.active = true;
  w.origin.copy(origin);
  w.radius = 0.05;
  w.speed = speed !== undefined ? speed : 6.0;
  w.maxRadius = maxRadius !== undefined ? maxRadius : 14.0;
  if (color) {
    w.color[0] = color[0];
    w.color[1] = color[1];
    w.color[2] = color[2];
  } else {
    w.color[0] = 0.2;
    w.color[1] = 0.92;
    w.color[2] = 1.0;
  }
};

/**
 * Advances all active sonar waves (Zero-GC).
 * @param {number} dt
 */
FW.WSonar4D.prototype.update = function (dt) {
  for (var i = 0; i < this.maxWaves; i++) {
    var w = this._waves[i];
    if (!w.active) continue;
    w.radius += w.speed * dt;
    if (w.radius >= w.maxRadius) {
      w.active = false;
    }
  }
};

/**
 * Builds scanline line segments for all entities intersected by active sonar waves (Zero-GC).
 * @param {FW.Entity4D[]} entities
 * @returns {number} Vertex count in this.lineBuffer
 */
FW.WSonar4D.prototype.buildScanlines = function (entities) {
  var out = this.lineBuffer;
  var maxVerts = this.maxLineVertices;
  var vertCount = 0;

  var anyActive = false;
  for (var wi = 0; wi < this.maxWaves; wi++) {
    if (this._waves[wi].active) { anyActive = true; break; }
  }
  if (!anyActive) return 0;

  var edgePairs = [0, 1, 0, 2, 0, 3, 1, 2, 1, 3, 2, 3];

  for (var ei = 0; ei < entities.length; ei++) {
    var ent = entities[ei];
    if (!ent.visible || !ent.polytope) continue;
    var poly = ent.polytope;
    var maxScale = Math.max(Math.abs(ent.scale.x), Math.abs(ent.scale.y), Math.abs(ent.scale.z), Math.abs(ent.scale.w));
    var boundR = poly.boundingRadius4D * maxScale;

    for (var wj = 0; wj < this.maxWaves; wj++) {
      var wave = this._waves[wj];
      if (!wave.active) continue;

      var distCenter = ent.position.distanceTo(wave.origin);
      if (Math.abs(distCenter - wave.radius) > boundR + this.bandWidth) continue;

      if (poly.vertexCount * 4 > this._scratchVerts.length) {
        this._scratchVerts = new Float32Array(poly.vertexCount * 4);
      }

      var sv = this._scratchVerts;
      var srcV = poly.vertices;
      var m = ent.getRotationMatrix().elements;
      var px = ent.position.x, py = ent.position.y, pz = ent.position.z, pw = ent.position.w;
      var sx = ent.scale.x, sy = ent.scale.y, sz = ent.scale.z, sw = ent.scale.w;

      for (var vi = 0; vi < poly.vertexCount; vi++) {
        var o = vi * 4;
        var x = srcV[o] * sx, y = srcV[o + 1] * sy, z = srcV[o + 2] * sz, w = srcV[o + 3] * sw;
        sv[o]     = m[0] * x + m[4] * y + m[8] * z  + m[12] * w + px;
        sv[o + 1] = m[1] * x + m[5] * y + m[9] * z  + m[13] * w + py;
        sv[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14] * w + pz;
        sv[o + 3] = m[3] * x + m[7] * y + m[11] * z + m[15] * w + pw;
      }

      var fade = Math.max(0, 1.0 - wave.radius / wave.maxRadius);
      var ox = wave.origin.x, oy = wave.origin.y, oz = wave.origin.z, ow = wave.origin.w;
      var tets = poly.tetrahedra;
      var rC = wave.color[0], gC = wave.color[1], bC = wave.color[2];

      for (var t = 0; t < poly.tetraCount; t++) {
        var to = t * 4;
        for (var e = 0; e < 12; e += 2) {
          if (vertCount + 2 > maxVerts) return vertCount;
          var aIdx = tets[to + edgePairs[e]] * 4;
          var bIdx = tets[to + edgePairs[e + 1]] * 4;

          var mx = (sv[aIdx] + sv[bIdx]) * 0.5 - ox;
          var my = (sv[aIdx + 1] + sv[bIdx + 1]) * 0.5 - oy;
          var mz = (sv[aIdx + 2] + sv[bIdx + 2]) * 0.5 - oz;
          var mw = (sv[aIdx + 3] + sv[bIdx + 3]) * 0.5 - ow;
          var dEdge = Math.sqrt(mx * mx + my * my + mz * mz + mw * mw);
          var shellDist = Math.abs(dEdge - wave.radius);
          if (shellDist > this.bandWidth) continue;

          var alpha = (1.0 - shellDist / this.bandWidth) * fade * 0.9;
          var base = vertCount * 7;
          out[base] = sv[aIdx]; out[base + 1] = sv[aIdx + 1]; out[base + 2] = sv[aIdx + 2];
          out[base + 3] = rC; out[base + 4] = gC; out[base + 5] = bC; out[base + 6] = alpha;

          out[base + 7] = sv[bIdx]; out[base + 8] = sv[bIdx + 1]; out[base + 9] = sv[bIdx + 2];
          out[base + 10] = rC; out[base + 11] = gC; out[base + 12] = bC; out[base + 13] = alpha;
          vertCount += 2;
        }
      }
    }
  }
  return vertCount;
};

/**
 * Renders active W-Sonar scanlines onto the WebGL canvas.
 * @param {FW.Renderer4D} renderer
 * @param {FW.Entity4D[]} entities
 * @param {FW.Camera4D} camera
 */
FW.WSonar4D.prototype.render = function (renderer, entities, camera) {
  var vertCount = this.buildScanlines(entities);
  if (vertCount > 0) {
    renderer.renderLines(this.lineBuffer, vertCount, camera, true);
  }
};

/**
 * W-Echo: W-Axis Hyperplane Afterimage Trail.
 * Captures 3D cross-sectional wireframe slices left behind as the camera moves along the W-axis.
 * Zero-GC pre-allocated ring buffer.
 * @class
 * @param {Object} [options]
 */
FW.WEchoTrail = function WEchoTrail(options) {
  var opts = options || {};
  this.maxEchoes = opts.maxEchoes || 10;
  this.maxVertsPerEcho = opts.maxVertsPerEcho || 2048;
  this.wThreshold = opts.wThreshold !== undefined ? opts.wThreshold : 0.25;
  this.echoLife = opts.echoLife !== undefined ? opts.echoLife : 1.1;
  this.color = opts.color ? opts.color.slice() : [0.45, 0.85, 1.0];

  this._lastW = null;
  this._echoes = new Array(this.maxEchoes);
  for (var i = 0; i < this.maxEchoes; i++) {
    this._echoes[i] = {
      active: false,
      age: 0,
      w: 0,
      vertCount: 0,
      positions: new Float32Array(this.maxVertsPerEcho * 3)
    };
  }
  this._cursor = 0;
  this._renderBuffer = new Float32Array(this.maxEchoes * this.maxVertsPerEcho * 7);
  this._slicer = new FW.Slicer(2048);
};

/**
 * Updates echo ages and captures a new W-slice snapshot whenever camera.w moves by wThreshold.
 * @param {number} dt
 * @param {FW.Camera4D} camera
 * @param {FW.Entity4D[]} entities
 */
FW.WEchoTrail.prototype.update = function (dt, camera, entities) {
  for (var i = 0; i < this.maxEchoes; i++) {
    var ec = this._echoes[i];
    if (!ec.active) continue;
    ec.age += dt;
    if (ec.age >= this.echoLife) {
      ec.active = false;
    }
  }

  if (this._lastW === null) {
    this._lastW = camera.w;
    return;
  }

  if (Math.abs(camera.w - this._lastW) >= this.wThreshold) {
    this.capture(camera, entities);
    this._lastW = camera.w;
  }
};

/**
 * Captures the current W-hyperplane 3D slice outline into the echo ring buffer (Zero-GC).
 * @param {FW.Camera4D} camera
 * @param {FW.Entity4D[]} entities
 */
FW.WEchoTrail.prototype.capture = function (camera, entities) {
  var slot = this._echoes[this._cursor];
  this._cursor = (this._cursor + 1) % this.maxEchoes;
  slot.active = true;
  slot.age = 0;
  slot.w = camera.w;
  slot.vertCount = 0;

  var posOut = slot.positions;
  var maxVerts = this.maxVertsPerEcho;
  var stride = this._slicer.stride;

  for (var i = 0; i < entities.length; i++) {
    var ent = entities[i];
    if (!ent.visible || !ent.polytope) continue;
    this._slicer.begin();
    var vCount = this._slicer.slicePolytope(ent.polytope, ent.getRotationMatrix(), ent.position, ent.scale, camera);
    if (vCount === 0) continue;

    var sb = this._slicer.vertexBuffer;
    for (var v = 0; v < vCount; v += 3) {
      if (slot.vertCount + 6 > maxVerts) return;
      var b0 = v * stride;
      var b1 = (v + 1) * stride;
      var b2 = (v + 2) * stride;
      var d = slot.vertCount * 3;
      // Triangle edges as 3 line segments
      posOut[d] = sb[b0]; posOut[d + 1] = sb[b0 + 1]; posOut[d + 2] = sb[b0 + 2];
      posOut[d + 3] = sb[b1]; posOut[d + 4] = sb[b1 + 1]; posOut[d + 5] = sb[b1 + 2];

      posOut[d + 6] = sb[b1]; posOut[d + 7] = sb[b1 + 1]; posOut[d + 8] = sb[b1 + 2];
      posOut[d + 9] = sb[b2]; posOut[d + 10] = sb[b2 + 1]; posOut[d + 11] = sb[b2 + 2];

      posOut[d + 12] = sb[b2]; posOut[d + 13] = sb[b2 + 1]; posOut[d + 14] = sb[b2 + 2];
      posOut[d + 15] = sb[b0]; posOut[d + 16] = sb[b0 + 1]; posOut[d + 17] = sb[b0 + 2];
      slot.vertCount += 6;
    }
  }
};

/**
 * Renders all active W-Echo trails onto the WebGL canvas.
 * @param {FW.Renderer4D} renderer
 * @param {FW.Camera4D} camera
 */
FW.WEchoTrail.prototype.render = function (renderer, camera) {
  var out = this._renderBuffer;
  var totalVerts = 0;
  var rC = this.color[0], gC = this.color[1], bC = this.color[2];

  for (var i = 0; i < this.maxEchoes; i++) {
    var ec = this._echoes[i];
    if (!ec.active || ec.vertCount === 0) continue;
    var alpha = Math.max(0, 1.0 - ec.age / this.echoLife) * 0.45;
    var src = ec.positions;
    for (var v = 0; v < ec.vertCount; v++) {
      var s = v * 3;
      var d = totalVerts * 7;
      out[d] = src[s];
      out[d + 1] = src[s + 1];
      out[d + 2] = src[s + 2];
      out[d + 3] = rC;
      out[d + 4] = gC;
      out[d + 5] = bC;
      out[d + 6] = alpha;
      totalVerts++;
    }
  }

  if (totalVerts > 0) {
    renderer.renderLines(out, totalVerts, camera, true);
  }
};

/**
 * Clears all active echo frames.
 */
FW.WEchoTrail.prototype.clear = function () {
  for (var i = 0; i < this.maxEchoes; i++) {
    this._echoes[i].active = false;
  }
  this._lastW = null;
};

/**
 * 4D Reference Spatial Grid rendered with gl.LINES.
 * Glow intensity and hue shift dynamically based on W-distance from camera.
 * @class
 * @param {Object} [options]
 */
FW.Grid4D = function Grid4D(options) {
  var opts = options || {};
  this.size = opts.size !== undefined ? opts.size : 10;
  this.divisions = opts.divisions !== undefined ? opts.divisions : 10;
  this.wLayers = opts.wLayers !== undefined ? opts.wLayers : 3;
  this.wSpacing = opts.wSpacing !== undefined ? opts.wSpacing : 1.5;
  this.y = opts.y !== undefined ? opts.y : -1.5;

  var linesPerLayer = (this.divisions + 1) * 2;
  var totalLayers = this.wLayers * 2 + 1;
  this.maxVertices = linesPerLayer * 2 * totalLayers;
  this.buffer = new Float32Array(this.maxVertices * 7);
};

/**
 * Populates the vertex buffer for the current camera W-coordinate.
 * @param {number} cameraW
 * @returns {number} Vertex count
 */
FW.Grid4D.prototype.build = function (cameraW) {
  var half = this.size * 0.5;
  var step = this.size / this.divisions;
  var idx = 0;
  var out = this.buffer;
  var baseLayer = Math.round(cameraW / this.wSpacing);

  for (var lw = -this.wLayers; lw <= this.wLayers; lw++) {
    var wPos = (baseLayer + lw) * this.wSpacing;
    var dw = wPos - cameraW;
    var dist = Math.abs(dw);
    var alpha = Math.max(0.04, 0.55 * Math.exp(-dist * 0.65));

    var r = dw > 0 ? Math.min(1, 0.25 + dist * 0.35) : 0.1;
    var g = Math.max(0.18, 0.7 - dist * 0.22);
    var b = dw < 0 ? Math.min(1, 0.35 + dist * 0.35) : 0.45;

    for (var i = 0; i <= this.divisions; i++) {
      var c = -half + i * step;
      out[idx++] = -half; out[idx++] = this.y; out[idx++] = c;
      out[idx++] = r; out[idx++] = g; out[idx++] = b; out[idx++] = alpha;
      out[idx++] = half;  out[idx++] = this.y; out[idx++] = c;
      out[idx++] = r; out[idx++] = g; out[idx++] = b; out[idx++] = alpha;

      out[idx++] = c; out[idx++] = this.y; out[idx++] = -half;
      out[idx++] = r; out[idx++] = g; out[idx++] = b; out[idx++] = alpha;
      out[idx++] = c; out[idx++] = this.y; out[idx++] = half;
      out[idx++] = r; out[idx++] = g; out[idx++] = b; out[idx++] = alpha;
    }
  }
  return idx / 7;
};

/**
 * Zero-GC 4D Particle System (X, Y, Z, W).
 * Only particles passing near the camera W-hyperplane are rendered via additive gl.POINTS.
 * @class
 * @param {number} [maxParticles=2048]
 */
FW.Particles4D = function Particles4D(maxParticles) {
  this.maxParticles = maxParticles || 2048;
  this.sliceThickness = 1.2;
  this.activeCount = 0;

  this.x = new Float32Array(this.maxParticles);
  this.y = new Float32Array(this.maxParticles);
  this.z = new Float32Array(this.maxParticles);
  this.w = new Float32Array(this.maxParticles);
  this.vx = new Float32Array(this.maxParticles);
  this.vy = new Float32Array(this.maxParticles);
  this.vz = new Float32Array(this.maxParticles);
  this.vw = new Float32Array(this.maxParticles);
  this.life = new Float32Array(this.maxParticles);
  this.maxLife = new Float32Array(this.maxParticles);
  this.size = new Float32Array(this.maxParticles);
  this.r = new Float32Array(this.maxParticles);
  this.g = new Float32Array(this.maxParticles);
  this.b = new Float32Array(this.maxParticles);

  this.renderBuffer = new Float32Array(this.maxParticles * 8);
  this._cursor = 0;
};

/**
 * Spawns a single 4D particle.
 */
FW.Particles4D.prototype.spawn = function (x, y, z, w, vx, vy, vz, vw, life, size, color) {
  var i = this._cursor;
  this._cursor = (this._cursor + 1) % this.maxParticles;

  this.x[i] = x; this.y[i] = y; this.z[i] = z; this.w[i] = w;
  this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.vw[i] = vw;
  var l = life || 1.0;
  this.life[i] = l;
  this.maxLife[i] = l;
  this.size[i] = size || 0.12;
  if (color) {
    this.r[i] = color[0]; this.g[i] = color[1]; this.b[i] = color[2];
  } else {
    this.r[i] = 0.5; this.g[i] = 0.9; this.b[i] = 1.0;
  }
  if (this.activeCount < this.maxParticles) this.activeCount++;
};

/**
 * Emits a 4D spherical burst of particles.
 */
FW.Particles4D.prototype.burst = function (origin, count, speed, color) {
  var n = count || 48;
  var spd = speed || 3.0;
  for (var i = 0; i < n; i++) {
    var dx = Math.random() * 2 - 1;
    var dy = Math.random() * 2 - 1;
    var dz = Math.random() * 2 - 1;
    var dw = Math.random() * 2 - 1;
    var len = Math.sqrt(dx * dx + dy * dy + dz * dz + dw * dw) || 1;
    var s = spd * (0.4 + Math.random() * 0.6) / len;
    this.spawn(
      origin.x, origin.y, origin.z, origin.w,
      dx * s, dy * s, dz * s, dw * s,
      0.5 + Math.random() * 0.8,
      0.08 + Math.random() * 0.12,
      color
    );
  }
};

/**
 * Updates all active particles in 4D space.
 */
FW.Particles4D.prototype.update = function (dt, damping) {
  var damp = damping !== undefined ? Math.pow(damping, dt * 60) : 1.0;
  for (var i = 0; i < this.activeCount; i++) {
    if (this.life[i] <= 0) continue;
    this.life[i] -= dt;
    this.vx[i] *= damp;
    this.vy[i] *= damp;
    this.vz[i] *= damp;
    this.vw[i] *= damp;
    this.x[i] += this.vx[i] * dt;
    this.y[i] += this.vy[i] * dt;
    this.z[i] += this.vz[i] * dt;
    this.w[i] += this.vw[i] * dt;
  }
};

/**
 * Filters particles crossing the camera's W hyperplane and writes into renderBuffer.
 * @param {number} cameraW
 * @returns {number} Number of visible particles
 */
FW.Particles4D.prototype.buildRenderBuffer = function (cameraW) {
  var count = 0;
  var out = this.renderBuffer;
  var thick = this.sliceThickness;

  for (var i = 0; i < this.activeCount; i++) {
    if (this.life[i] <= 0) continue;
    var dw = Math.abs(this.w[i] - cameraW);
    if (dw > thick) continue;

    var wFade = 1.0 - dw / thick;
    var lifeFade = Math.max(0, this.life[i] / this.maxLife[i]);
    var alpha = wFade * lifeFade;

    var o = count * 8;
    out[o] = this.x[i];
    out[o + 1] = this.y[i];
    out[o + 2] = this.z[i];
    out[o + 3] = this.r[i];
    out[o + 4] = this.g[i];
    out[o + 5] = this.b[i];
    out[o + 6] = alpha;
    out[o + 7] = this.size[i] * (0.5 + 0.5 * wFade);
    count++;
  }
  return count;
};

// ============================================================================
// 5. 4D CAMERA, CONTROLS & PROJECTOR
// ============================================================================

/**
 * 4D Camera managing 3D perspective/view, 6-plane 4D orientation (Euler4D / Rotor4D),
 * hyperplane tilt, projectionMode ('slice' | 'perspective4D'), 4D camera shake,
 * and built-in damped 4D controller (`attachControls`).
 * @class
 * @param {Object} [options]
 */
FW.Camera4D = function Camera4D(options) {
  var opts = options || {};
  this.position = opts.position ? opts.position.clone() : new FW.Vector4(0, 1.5, 5, 0);
  this.target = opts.target ? opts.target.clone() : new FW.Vector4(0, 0, 0, 0);
  this.up = { x: 0, y: 1, z: 0 };
  this.rotation = opts.rotation ? opts.rotation.clone() : new FW.Euler4D(0, 0, 0, 0, 0, 0);
  this.rotor = opts.rotor ? opts.rotor.clone() : null;
  this.projectionMode = opts.projectionMode || 'slice';
  this.wFocalLength = opts.wFocalLength !== undefined ? opts.wFocalLength : 3.5;

  this.fov = opts.fov !== undefined ? opts.fov : Math.PI / 3;
  this.aspect = opts.aspect !== undefined ? opts.aspect : 16 / 9;
  this.near = opts.near !== undefined ? opts.near : 0.1;
  this.far = opts.far !== undefined ? opts.far : 200;

  this._view = new FW.Matrix4D();
  this._proj = new FW.Matrix4D();
  this._viewProj = new FW.Matrix4D();
  this._rotMatrix = new FW.Matrix4D();
  this._sliceNormal = new FW.Vector4(0, 0, 0, 1);
  this._wAxisUnit = new FW.Vector4(0, 0, 0, 1);

  this._shakeIntensity = 0;
  this._shakeDuration = 0;
  this._shakeTimer = 0;
  this._shakeOffset = new FW.Vector4();
  this._effectivePos = new FW.Vector4();
  this._controls = null;
};

Object.defineProperty(FW.Camera4D.prototype, 'w', {
  get: function () { return this.position.w; },
  set: function (val) { this.position.w = val; }
});

/**
 * Returns the camera's 4x4 4D rotation matrix (from Rotor4D if present, otherwise Euler4D).
 * @returns {FW.Matrix4D}
 */
FW.Camera4D.prototype.getRotationMatrix = function () {
  if (this.rotor) {
    return this.rotor.toMatrix4D(this._rotMatrix);
  }
  return this._rotMatrix.fromEuler4D(this.rotation);
};

/**
 * Computes and returns the tilted 4D slice hyperplane unit normal: R_cam * (0, 0, 0, 1)^T.
 * @returns {FW.Vector4}
 */
FW.Camera4D.prototype.getSliceNormal = function () {
  var rot = this.getRotationMatrix();
  return rot.transformVector4(this._wAxisUnit, this._sliceNormal).normalize();
};

/**
 * Attaches a built-in damped 4D camera controller driven by an Input4D instance.
 * Enables 3D look rotation (drag), 4D XW/YW tilt (Shift+drag or I/K/J/L),
 * W-axis slice movement (wheel or R/F), and 6-axis + W-axis local movement (WASD + QE + RF).
 * @param {FW.Input4D} input
 * @param {Object} [options]
 * @returns {{update:Function, detach:Function}}
 */
FW.Camera4D.prototype.attachControls = function (input, options) {
  var opts = options || {};
  var cam = this;
  var moveSpeed = opts.moveSpeed !== undefined ? opts.moveSpeed : 4.5;
  var lookSensitivity = opts.lookSensitivity !== undefined ? opts.lookSensitivity : 0.0055;
  var tiltSensitivity = opts.tiltSensitivity !== undefined ? opts.tiltSensitivity : 0.0045;
  var wSpeed = opts.wSpeed !== undefined ? opts.wSpeed : 2.5;
  var damping = opts.damping !== undefined ? opts.damping : 10.0;
  var lookDistance = opts.lookDistance !== undefined ? opts.lookDistance : 5.0;

  var dx = cam.target.x - cam.position.x;
  var dy = cam.target.y - cam.position.y;
  var dz = cam.target.z - cam.position.z;
  var horiz = Math.sqrt(dx * dx + dz * dz) || 1;
  var initYaw = Math.atan2(dx, -dz);
  var initPitch = Math.atan2(dy, horiz);

  var ctrl = {
    enabled: true,
    yaw: initYaw,
    pitch: initPitch,
    targetYaw: initYaw,
    targetPitch: initPitch,
    targetXW: cam.rotation.xw,
    targetYW: cam.rotation.yw,
    vel: new FW.Vector4(0, 0, 0, 0),
    moveInput: new FW.Vector4(0, 0, 0, 0),
    update: function (dt) {
      if (!ctrl.enabled || !input) return;
      var deltas = input.consumeDeltas();
      var shiftHeld = input.isDown('ShiftLeft') || input.isDown('ShiftRight');

      if (shiftHeld) {
        ctrl.targetXW += deltas.dx * tiltSensitivity;
        ctrl.targetYW += deltas.dy * tiltSensitivity;
      } else {
        ctrl.targetYaw += deltas.dx * lookSensitivity;
        ctrl.targetPitch = Math.max(-1.45, Math.min(1.45, ctrl.targetPitch - deltas.dy * lookSensitivity));
      }

      // Keyboard 4D hyperplane tilt (J/L for XW, I/K for YW)
      if (input.isDown('KeyJ')) ctrl.targetXW -= 1.2 * dt;
      if (input.isDown('KeyL')) ctrl.targetXW += 1.2 * dt;
      if (input.isDown('KeyI')) ctrl.targetYW += 1.2 * dt;
      if (input.isDown('KeyK')) ctrl.targetYW -= 1.2 * dt;

      var lerpFactor = 1.0 - Math.exp(-damping * dt);
      ctrl.yaw += (ctrl.targetYaw - ctrl.yaw) * lerpFactor;
      ctrl.pitch += (ctrl.targetPitch - ctrl.pitch) * lerpFactor;

      cam.rotation.xz = ctrl.yaw;
      cam.rotation.yz = ctrl.pitch;
      cam.rotation.xw += (ctrl.targetXW - cam.rotation.xw) * lerpFactor;
      cam.rotation.yw += (ctrl.targetYW - cam.rotation.yw) * lerpFactor;

      // Local 6-axis + W-axis movement (WASD + QE + RF)
      input.getMoveVector4(ctrl.moveInput);
      var sinY = Math.sin(ctrl.yaw), cosY = Math.cos(ctrl.yaw);
      var fwdX = sinY, fwdZ = -cosY;
      var rightX = cosY, rightZ = sinY;

      var desiredVx = (rightX * ctrl.moveInput.x - fwdX * ctrl.moveInput.z) * moveSpeed;
      var desiredVy = ctrl.moveInput.y * moveSpeed;
      var desiredVz = (rightZ * ctrl.moveInput.x - fwdZ * ctrl.moveInput.z) * moveSpeed;
      var desiredVw = ctrl.moveInput.w * wSpeed + (deltas.dw * 12.0);

      ctrl.vel.x += (desiredVx - ctrl.vel.x) * lerpFactor;
      ctrl.vel.y += (desiredVy - ctrl.vel.y) * lerpFactor;
      ctrl.vel.z += (desiredVz - ctrl.vel.z) * lerpFactor;
      ctrl.vel.w += (desiredVw - ctrl.vel.w) * lerpFactor;

      cam.position.x += ctrl.vel.x * dt;
      cam.position.y += ctrl.vel.y * dt;
      cam.position.z += ctrl.vel.z * dt;
      cam.position.w += ctrl.vel.w * dt;

      var cosP = Math.cos(ctrl.pitch), sinP = Math.sin(ctrl.pitch);
      cam.target.x = cam.position.x + fwdX * cosP * lookDistance;
      cam.target.y = cam.position.y + sinP * lookDistance;
      cam.target.z = cam.position.z + fwdZ * cosP * lookDistance;
      cam.target.w = cam.position.w;
    },
    detach: function () {
      ctrl.enabled = false;
      if (cam._controls === ctrl) cam._controls = null;
    }
  };

  this._controls = ctrl;
  return ctrl;
};

/**
 * Detaches any active camera controller.
 */
FW.Camera4D.prototype.detachControls = function () {
  if (this._controls) {
    this._controls.detach();
    this._controls = null;
  }
};

/**
 * Triggers a 4-dimensional camera shake across X, Y, Z, and W.
 */
FW.Camera4D.prototype.shake4D = function (intensity, duration) {
  this._shakeIntensity = intensity;
  this._shakeDuration = duration || 0.3;
  this._shakeTimer = this._shakeDuration;
};

/**
 * Advances camera controls (if attached) and camera shake state.
 */
FW.Camera4D.prototype.update = function (dt) {
  if (this._controls && this._controls.enabled) {
    this._controls.update(dt);
  }
  if (this._shakeTimer > 0) {
    this._shakeTimer = Math.max(0, this._shakeTimer - dt);
    var k = (this._shakeTimer / this._shakeDuration) * this._shakeIntensity;
    this._shakeOffset.set(
      (Math.random() * 2 - 1) * k,
      (Math.random() * 2 - 1) * k,
      (Math.random() * 2 - 1) * k,
      (Math.random() * 2 - 1) * k * 0.5
    );
  } else {
    this._shakeOffset.set(0, 0, 0, 0);
  }
};

/**
 * Returns effective 4D camera position including 4D shake offset.
 * @returns {FW.Vector4}
 */
FW.Camera4D.prototype.getEffectivePosition = function () {
  return this._effectivePos.copy(this.position).add(this._shakeOffset);
};

/**
 * Computes and returns the combined 3D View-Projection matrix.
 * @returns {FW.Matrix4D}
 */
FW.Camera4D.prototype.getViewProjectionMatrix = function () {
  var pos = this.getEffectivePosition();
  this._view.makeLookAt(pos, this.target, this.up);
  this._proj.makePerspective(this.fov, this.aspect, this.near, this.far);
  return this._viewProj.multiplyMatrices(this._proj, this._view);
};

/**
 * HUD projection bridge for mapping 4D world coordinates to 2D screen pixels.
 * @namespace FW.Projector
 */
FW.Projector = {
  toScreen: function (vec4, camera4D, width, height) {
    var vp = camera4D.getViewProjectionMatrix().elements;
    var x = vec4.x, y = vec4.y, z = vec4.z;
    var cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
    var cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
    var cz = vp[2] * x + vp[6] * y + vp[10] * z + vp[14];
    var cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];

    var dw = vec4.w - camera4D.w;
    if (cw <= FW.EPSILON) {
      return { x: -9999, y: -9999, z: 1, w: vec4.w, dw: dw, visible: false };
    }
    var invW = 1 / cw;
    var ndcX = cx * invW;
    var ndcY = cy * invW;
    var ndcZ = cz * invW;

    return {
      x: (ndcX * 0.5 + 0.5) * width,
      y: (1 - (ndcY * 0.5 + 0.5)) * height,
      z: ndcZ,
      w: vec4.w,
      dw: dw,
      visible: ndcZ >= -1 && ndcZ <= 1 && ndcX >= -1.2 && ndcX <= 1.2 && ndcY >= -1.2 && ndcY <= 1.2
    };
  }
};

// ============================================================================
// 6. GAME ENGINE CORE (Entity4D, Scene4D, Tweens, Input4D, Physics4D, GravityWell4D, Audio4D, DebugHUD4D, Game)
// ============================================================================

/**
 * 4D Scene Object combining a Polytope, Material4D, 4D transform, event emitter, and optional physics body.
 * @class
 * @param {FW.Polytope} polytope
 * @param {FW.Material4D} [material]
 */
FW.Entity4D = function Entity4D(polytope, material) {
  this.polytope = polytope;
  this.material = material || new FW.Material4D();
  this.position = new FW.Vector4(0, 0, 0, 0);
  this.rotation = new FW.Euler4D(0, 0, 0, 0, 0, 0);
  this.rotor = null;
  this.scale = new FW.Vector4(1, 1, 1, 1);
  this.velocity = new FW.Vector4(0, 0, 0, 0);
  this.visible = true;
  this.tag = '';
  this.collider = null;
  this.onCollision = null;
  this.onTrigger = null;
  this._rotMatrix = new FW.Matrix4D();
  this._listeners = Object.create(null);
};

FW.EventEmitter.mixin(FW.Entity4D);

/**
 * Returns the 4x4 rotation matrix for this entity.
 * Uses Rotor4D if assigned, otherwise Euler4D.
 * @returns {FW.Matrix4D}
 */
FW.Entity4D.prototype.getRotationMatrix = function () {
  if (this.rotor) {
    return this.rotor.toMatrix4D(this._rotMatrix);
  }
  return this._rotMatrix.fromEuler4D(this.rotation);
};

/**
 * Alias for FW.Entity4D.
 * @class
 */
FW.Mesh4D = FW.Entity4D;

/**
 * Base 4D Scene class managing entities, camera, grid, particles, W-Sonar, W-Echo, W-Shadows, and events.
 * @class
 */
FW.Scene4D = function Scene4D() {
  this.entities = [];
  this.camera = new FW.Camera4D();
  this.grid = new FW.Grid4D();
  this.particles = new FW.Particles4D();
  this.sonar = new FW.WSonar4D();
  this.echoTrail = null;
  this.showGrid = true;
  this.showWShadows = false;
  this._listeners = Object.create(null);
};

FW.EventEmitter.mixin(FW.Scene4D);

/**
 * Adds an Entity4D to the scene and emits `entityAdded`.
 * @param {FW.Entity4D} entity
 * @returns {FW.Entity4D}
 */
FW.Scene4D.prototype.addObject = function (entity) {
  this.entities.push(entity);
  this.emit('entityAdded', entity);
  return entity;
};

/**
 * Removes an Entity4D from the scene and emits `entityRemoved`.
 * @param {FW.Entity4D} entity
 */
FW.Scene4D.prototype.removeObject = function (entity) {
  var idx = this.entities.indexOf(entity);
  if (idx !== -1) {
    this.entities.splice(idx, 1);
    this.emit('entityRemoved', entity);
  }
};

/** @param {FW.Game} game */
FW.Scene4D.prototype.onEnter = function (game) {
  this.emit('enter', game);
};

/** @param {FW.Game} game */
FW.Scene4D.prototype.onExit = function (game) {
  this.emit('exit', game);
};

/**
 * Fixed-timestep update hook (60Hz).
 * @param {number} dt
 * @param {FW.Game} game
 */
FW.Scene4D.prototype.onUpdate = function (dt, game) {
  this.camera.update(dt);
  this.particles.update(dt);
  if (this.sonar) this.sonar.update(dt);
  if (this.echoTrail) this.echoTrail.update(dt, this.camera, this.entities);
  this.emit('update', dt, game);
};

/**
 * Render hook.
 * @param {FW.Renderer4D} renderer
 */
FW.Scene4D.prototype.onRender = function (renderer) {
  renderer.clear();
  if (this.showGrid && this.grid) {
    renderer.renderGrid(this.grid, this.camera);
  }
  if (this.showWShadows) {
    renderer.renderWShadows(this.entities, this.camera);
  }
  renderer.renderObjects(this.entities, this.camera);
  if (this.echoTrail) {
    this.echoTrail.render(renderer, this.camera);
  }
  if (this.sonar) {
    this.sonar.render(renderer, this.entities, this.camera);
  }
  if (this.particles) {
    renderer.renderParticles(this.particles, this.camera);
  }
  this.emit('render', renderer);
};

/**
 * Releases scene resources and listeners.
 */
FW.Scene4D.prototype.dispose = function () {
  this.camera.detachControls();
  this.entities.length = 0;
  if (this.echoTrail) this.echoTrail.clear();
  this.removeAllListeners();
};

/**
 * Easing functions and 4D Tween engine (4D position & 6-plane rotation).
 * @class
 */
FW.Tweens = function Tweens() {
  this._list = [];
};

FW.Tweens.Easings = {
  linear: function (t) { return t; },
  easeInQuad: function (t) { return t * t; },
  easeOutQuad: function (t) { return t * (2 - t); },
  easeInOutQuad: function (t) { return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; },
  easeOutCubic: function (t) { return 1 - Math.pow(1 - t, 3); },
  easeInOutCubic: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
  easeOutBack: function (t) {
    var c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
};

/**
 * Creates a tween animating properties on target.
 */
FW.Tweens.prototype.to = function (target, toProps, duration, options) {
  var opts = options || {};
  var keys = Object.keys(toProps);
  var fromProps = {};
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    fromProps[k] = target[k] !== undefined ? target[k] : 0;
  }
  var easingFn = typeof opts.easing === 'function'
    ? opts.easing
    : (FW.Tweens.Easings[opts.easing || 'easeInOutQuad'] || FW.Tweens.Easings.linear);

  var tween = {
    target: target,
    keys: keys,
    from: fromProps,
    to: toProps,
    duration: Math.max(0.0001, duration),
    elapsed: 0,
    easing: easingFn,
    onComplete: opts.onComplete || null,
    done: false
  };
  this._list.push(tween);
  return tween;
};

/**
 * Updates all active tweens.
 * @param {number} dt
 */
FW.Tweens.prototype.update = function (dt) {
  for (var i = this._list.length - 1; i >= 0; i--) {
    var tw = this._list[i];
    tw.elapsed += dt;
    var raw = Math.min(1, tw.elapsed / tw.duration);
    var k = tw.easing(raw);
    for (var j = 0; j < tw.keys.length; j++) {
      var key = tw.keys[j];
      tw.target[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * k;
    }
    if (raw >= 1) {
      tw.done = true;
      this._list.splice(i, 1);
      if (tw.onComplete) tw.onComplete(tw.target);
    }
  }
};

/**
 * Removes all active tweens.
 */
FW.Tweens.prototype.clear = function () {
  this._list.length = 0;
};

/**
 * Unified 4D Input Manager (Keyboard, Mouse Drag, Wheel W-axis, Touch).
 * @class
 * @param {HTMLElement} [element=window]
 */
FW.Input4D = function Input4D(element) {
  this.element = element || (typeof window !== 'undefined' ? window : null);
  this.keys = Object.create(null);
  this.pointerDown = false;
  this.pointerX = 0;
  this.pointerY = 0;
  this.deltaX = 0;
  this.deltaY = 0;
  this.wheelW = 0;
  this._lastTouchDist = 0;
  this._deltasOut = { dx: 0, dy: 0, dw: 0 };

  if (this.element && this.element.addEventListener) {
    this._bindEvents();
  }
};

FW.Input4D.prototype._bindEvents = function () {
  var self = this;
  var keyTarget = typeof window !== 'undefined' ? window : this.element;
  this._keyTarget = keyTarget;

  this._onKeyDown = function (e) { self.keys[e.code] = true; };
  this._onKeyUp = function (e) { self.keys[e.code] = false; };
  keyTarget.addEventListener('keydown', this._onKeyDown);
  keyTarget.addEventListener('keyup', this._onKeyUp);

  this._onMouseDown = function (e) {
    self.pointerDown = true;
    self.pointerX = e.clientX;
    self.pointerY = e.clientY;
  };
  this._onMouseMove = function (e) {
    if (self.pointerDown) {
      self.deltaX += e.clientX - self.pointerX;
      self.deltaY += e.clientY - self.pointerY;
    }
    self.pointerX = e.clientX;
    self.pointerY = e.clientY;
  };
  this._onMouseUp = function () { self.pointerDown = false; };
  this._onWheel = function (e) {
    self.wheelW += e.deltaY * 0.003;
  };

  this._onTouchStart = function (e) {
    if (e.touches.length === 1) {
      self.pointerDown = true;
      self.pointerX = e.touches[0].clientX;
      self.pointerY = e.touches[0].clientY;
    } else if (e.touches.length === 2) {
      var dx = e.touches[0].clientX - e.touches[1].clientX;
      var dy = e.touches[0].clientY - e.touches[1].clientY;
      self._lastTouchDist = Math.sqrt(dx * dx + dy * dy);
    }
  };
  this._onTouchMove = function (e) {
    if (e.touches.length === 1 && self.pointerDown) {
      self.deltaX += e.touches[0].clientX - self.pointerX;
      self.deltaY += e.touches[0].clientY - self.pointerY;
      self.pointerX = e.touches[0].clientX;
      self.pointerY = e.touches[0].clientY;
    } else if (e.touches.length === 2) {
      var dx = e.touches[0].clientX - e.touches[1].clientX;
      var dy = e.touches[0].clientY - e.touches[1].clientY;
      var dist = Math.sqrt(dx * dx + dy * dy);
      self.wheelW += (self._lastTouchDist - dist) * 0.015;
      self._lastTouchDist = dist;
    }
  };
  this._onTouchEnd = function () { self.pointerDown = false; };

  this.element.addEventListener('mousedown', this._onMouseDown);
  keyTarget.addEventListener('mousemove', this._onMouseMove);
  keyTarget.addEventListener('mouseup', this._onMouseUp);
  this.element.addEventListener('wheel', this._onWheel, { passive: true });
  this.element.addEventListener('touchstart', this._onTouchStart, { passive: true });
  this.element.addEventListener('touchmove', this._onTouchMove, { passive: true });
  this.element.addEventListener('touchend', this._onTouchEnd);
};

/**
 * Returns true if the given KeyboardEvent.code is currently pressed.
 * @param {string} code
 * @returns {boolean}
 */
FW.Input4D.prototype.isDown = function (code) {
  return !!this.keys[code];
};

/**
 * Computes a normalized 4D movement vector from WASD (XZ), QE (Y), and RF (W).
 * @param {FW.Vector4} [out]
 * @returns {FW.Vector4}
 */
FW.Input4D.prototype.getMoveVector4 = function (out) {
  var v = out || new FW.Vector4();
  var x = (this.isDown('KeyD') || this.isDown('ArrowRight') ? 1 : 0) -
          (this.isDown('KeyA') || this.isDown('ArrowLeft') ? 1 : 0);
  var y = (this.isDown('KeyE') || this.isDown('Space') ? 1 : 0) -
          (this.isDown('KeyQ') ? 1 : 0);
  var z = (this.isDown('KeyS') || this.isDown('ArrowDown') ? 1 : 0) -
          (this.isDown('KeyW') || this.isDown('ArrowUp') ? 1 : 0);
  var w = (this.isDown('KeyR') ? 1 : 0) -
          (this.isDown('KeyF') ? 1 : 0);
  v.set(x, y, z, w);
  if (v.lengthSq() > 1) v.normalize();
  return v;
};

/**
 * Consumes accumulated pointer deltas and wheel W-offset at the end of a frame (Zero-GC).
 * @returns {{dx:number, dy:number, dw:number}}
 */
FW.Input4D.prototype.consumeDeltas = function () {
  var res = this._deltasOut;
  res.dx = this.deltaX;
  res.dy = this.deltaY;
  res.dw = this.wheelW;
  this.deltaX = 0;
  this.deltaY = 0;
  this.wheelW = 0;
  return res;
};

/**
 * Detaches all DOM event listeners registered by Input4D.
 */
FW.Input4D.prototype.dispose = function () {
  if (this._keyTarget && this._keyTarget.removeEventListener) {
    this._keyTarget.removeEventListener('keydown', this._onKeyDown);
    this._keyTarget.removeEventListener('keyup', this._onKeyUp);
    this._keyTarget.removeEventListener('mousemove', this._onMouseMove);
    this._keyTarget.removeEventListener('mouseup', this._onMouseUp);
  }
  if (this.element && this.element.removeEventListener) {
    this.element.removeEventListener('mousedown', this._onMouseDown);
    this.element.removeEventListener('wheel', this._onWheel);
    this.element.removeEventListener('touchstart', this._onTouchStart);
    this.element.removeEventListener('touchmove', this._onTouchMove);
    this.element.removeEventListener('touchend', this._onTouchEnd);
  }
  this.keys = Object.create(null);
};

/**
 * 4D Gravity Well spatial force field.
 * Applies attraction, repulsion, or W-axis warping based on 4D Euclidean distance
 * with configurable W-axis sensitivity (`wWeight`).
 * @class
 * @param {Object} [options]
 */
FW.GravityWell4D = function GravityWell4D(options) {
  var opts = options || {};
  this.position = opts.position ? opts.position.clone() : new FW.Vector4(0, 0, 0, 0);
  this.strength = opts.strength !== undefined ? opts.strength : 12.0;
  this.radius = opts.radius !== undefined ? opts.radius : 8.0;
  this.minDistance = opts.minDistance !== undefined ? opts.minDistance : 0.4;
  this.wWeight = opts.wWeight !== undefined ? opts.wWeight : 1.5;
  this.mode = opts.mode || 'attract'; // 'attract' | 'repel' | 'warpW'
  this.warpRadius = opts.warpRadius !== undefined ? opts.warpRadius : 0.85;
  this.warpTargetW = opts.warpTargetW !== undefined ? opts.warpTargetW : 0.0;
  this.enabled = opts.enabled !== undefined ? opts.enabled : true;
};

/**
 * Applies this 4D gravity well to an array of Entity4D objects (Zero-GC).
 * @param {FW.Entity4D[]} entities
 * @param {number} dt
 */
FW.GravityWell4D.prototype.apply = function (entities, dt) {
  if (!this.enabled) return;
  var wx = this.position.x, wy = this.position.y, wz = this.position.z, ww = this.position.w;
  var rMaxSq = this.radius * this.radius;
  var minD = this.minDistance;
  var wMul = this.wWeight;

  for (var i = 0; i < entities.length; i++) {
    var ent = entities[i];
    if (!ent.collider || ent.collider.isStatic) continue;

    var dx = wx - ent.position.x;
    var dy = wy - ent.position.y;
    var dz = wz - ent.position.z;
    var dw = ww - ent.position.w;
    var dSq = dx * dx + dy * dy + dz * dz + (dw * dw * wMul);
    if (dSq > rMaxSq || dSq < FW.EPSILON) continue;

    var dist = Math.sqrt(dSq);
    if (this.mode === 'warpW' && dist <= this.warpRadius) {
      ent.position.w = this.warpTargetW;
      ent.emit('warpW', this);
      continue;
    }

    var effDist = Math.max(minD, dist);
    var accel = (this.strength / (effDist * effDist)) * (1.0 - dist / this.radius);
    if (this.mode === 'repel') accel = -accel;

    var invD = accel * dt / dist;
    ent.velocity.x += dx * invD;
    ent.velocity.y += dy * invD;
    ent.velocity.z += dz * invD;
    ent.velocity.w += dw * invD * wMul;
  }
};

/**
 * 4D Physics Engine supporting 4D gravity, GravityWell4D fields, substeps, triggers,
 * 4D AABB, rotation-aware 4D OBB (Rotor4D / Euler4D), 4D Hypersphere collisions, and 4D raycasting.
 * @class
 * @param {FW.Vector4} [gravity]
 */
FW.Physics4D = function Physics4D(gravity) {
  this.gravity = gravity || new FW.Vector4(0, -9.8, 0, 0);
  this.gravityWells = [];

  // Zero-GC scratch vectors and matrices for 4D OBB SAT & raycasting
  this._matA = new FW.Matrix4D();
  this._matB = new FW.Matrix4D();
  this._diff = new FW.Vector4();
  this._localP = new FW.Vector4();
  this._localDir = new FW.Vector4();
  this._localN = new FW.Vector4();
  this._worldN = new FW.Vector4();
  this._axes = new Float32Array(8 * 4);
  this._heA = new Float32Array(4);
  this._heB = new Float32Array(4);
};

/**
 * Registers a FW.GravityWell4D field with this physics world.
 * @param {FW.GravityWell4D} well
 * @returns {FW.GravityWell4D}
 */
FW.Physics4D.prototype.addGravityWell = function (well) {
  this.gravityWells.push(well);
  return well;
};

/**
 * Removes a FW.GravityWell4D field from this physics world.
 * @param {FW.GravityWell4D} well
 */
FW.Physics4D.prototype.removeGravityWell = function (well) {
  var idx = this.gravityWells.indexOf(well);
  if (idx !== -1) this.gravityWells.splice(idx, 1);
};

/**
 * Creates a 4D Hypersphere collider descriptor.
 * @param {number} radius
 * @param {number} [mass=1]
 * @param {number} [restitution=0.5]
 * @param {boolean} [isTrigger=false]
 * @returns {Object}
 */
FW.Physics4D.createHypersphereCollider = function (radius, mass, restitution, isTrigger) {
  var trig = typeof isTrigger === 'object' && isTrigger !== null ? !!isTrigger.isTrigger : !!isTrigger;
  return {
    type: 'hypersphere',
    radius: radius || 0.5,
    mass: mass !== undefined ? mass : 1,
    restitution: restitution !== undefined ? restitution : 0.5,
    isStatic: mass === 0,
    isTrigger: trig
  };
};

/**
 * Creates a 4D AABB collider descriptor.
 * @param {FW.Vector4} halfExtents
 * @param {number} [mass=1]
 * @param {number} [restitution=0.4]
 * @param {boolean} [isTrigger=false]
 * @returns {Object}
 */
FW.Physics4D.createAABB4DCollider = function (halfExtents, mass, restitution, isTrigger) {
  var trig = typeof isTrigger === 'object' && isTrigger !== null ? !!isTrigger.isTrigger : !!isTrigger;
  return {
    type: 'aabb4d',
    halfExtents: halfExtents || new FW.Vector4(0.5, 0.5, 0.5, 0.5),
    mass: mass !== undefined ? mass : 1,
    restitution: restitution !== undefined ? restitution : 0.4,
    isStatic: mass === 0,
    isTrigger: trig
  };
};

/**
 * Creates a rotation-aware 4D Oriented Bounding Box (OBB4D) collider descriptor
 * that automatically tracks the entity's 6-plane Rotor4D or Euler4D orientation.
 * @param {FW.Vector4} halfExtents
 * @param {number} [mass=1]
 * @param {number} [restitution=0.4]
 * @param {boolean} [isTrigger=false]
 * @returns {Object}
 */
FW.Physics4D.createOBB4DCollider = function (halfExtents, mass, restitution, isTrigger) {
  var trig = typeof isTrigger === 'object' && isTrigger !== null ? !!isTrigger.isTrigger : !!isTrigger;
  return {
    type: 'obb4d',
    halfExtents: halfExtents || new FW.Vector4(0.5, 0.5, 0.5, 0.5),
    mass: mass !== undefined ? mass : 1,
    restitution: restitution !== undefined ? restitution : 0.4,
    isStatic: mass === 0,
    isTrigger: trig
  };
};

/**
 * Tests and resolves 4D collision (or trigger overlap) between two Entity4D objects.
 * Supports hypersphere, aabb4d, and rotation-aware obb4d colliders (Zero-GC).
 * @param {FW.Entity4D} a
 * @param {FW.Entity4D} b
 * @returns {boolean} True if colliding / overlapping
 */
FW.Physics4D.prototype.resolvePair = function (a, b) {
  var ca = a.collider;
  var cb = b.collider;
  if (!ca || !cb || (ca.isStatic && cb.isStatic)) return false;

  var nx = 0, ny = 0, nz = 0, nw = 0, penetration = 0;

  if (ca.type === 'hypersphere' && cb.type === 'hypersphere') {
    var dx = b.position.x - a.position.x;
    var dy = b.position.y - a.position.y;
    var dz = b.position.z - a.position.z;
    var dw = b.position.w - a.position.w;
    var distSq = dx * dx + dy * dy + dz * dz + dw * dw;
    var rSum = ca.radius + cb.radius;
    if (distSq >= rSum * rSum) return false;
    var dist = Math.sqrt(distSq);
    if (dist < FW.EPSILON) {
      nx = 0; ny = 1; nz = 0; nw = 0;
      penetration = rSum;
    } else {
      var inv = 1 / dist;
      nx = dx * inv; ny = dy * inv; nz = dz * inv; nw = dw * inv;
      penetration = rSum - dist;
    }
  } else if (ca.type === 'aabb4d' && cb.type === 'aabb4d') {
    var ox = (ca.halfExtents.x + cb.halfExtents.x) - Math.abs(b.position.x - a.position.x);
    if (ox <= 0) return false;
    var oy = (ca.halfExtents.y + cb.halfExtents.y) - Math.abs(b.position.y - a.position.y);
    if (oy <= 0) return false;
    var oz = (ca.halfExtents.z + cb.halfExtents.z) - Math.abs(b.position.z - a.position.z);
    if (oz <= 0) return false;
    var ow = (ca.halfExtents.w + cb.halfExtents.w) - Math.abs(b.position.w - a.position.w);
    if (ow <= 0) return false;

    penetration = ox;
    nx = b.position.x >= a.position.x ? 1 : -1;
    if (oy < penetration) { penetration = oy; nx = 0; ny = b.position.y >= a.position.y ? 1 : -1; nz = 0; nw = 0; }
    if (oz < penetration) { penetration = oz; nx = 0; ny = 0; nz = b.position.z >= a.position.z ? 1 : -1; nw = 0; }
    if (ow < penetration) { penetration = ow; nx = 0; ny = 0; nz = 0; nw = b.position.w >= a.position.w ? 1 : -1; }
  } else if (ca.type === 'obb4d' && cb.type === 'hypersphere' || ca.type === 'hypersphere' && cb.type === 'obb4d') {
    var obb = ca.type === 'obb4d' ? a : b;
    var sphO = ca.type === 'hypersphere' ? a : b;
    var oMat = obb.getRotationMatrix();
    var heO = obb.collider.halfExtents;
    var radO = sphO.collider.radius;

    this._diff.set(
      sphO.position.x - obb.position.x,
      sphO.position.y - obb.position.y,
      sphO.position.z - obb.position.z,
      sphO.position.w - obb.position.w
    );
    oMat.transformVector4Transposed(this._diff, this._localP);

    var lx = Math.max(-heO.x, Math.min(this._localP.x, heO.x));
    var ly = Math.max(-heO.y, Math.min(this._localP.y, heO.y));
    var lz = Math.max(-heO.z, Math.min(this._localP.z, heO.z));
    var lw = Math.max(-heO.w, Math.min(this._localP.w, heO.w));

    var dlx = this._localP.x - lx;
    var dly = this._localP.y - ly;
    var dlz = this._localP.z - lz;
    var dlw = this._localP.w - lw;
    var dlSq = dlx * dlx + dly * dly + dlz * dlz + dlw * dlw;
    if (dlSq >= radO * radO) return false;

    var dl = Math.sqrt(dlSq);
    var signO = (ca.type === 'hypersphere') ? -1 : 1;
    if (dl < FW.EPSILON) {
      this._localN.set(0, signO, 0, 0);
      penetration = radO;
    } else {
      var invDl = signO / dl;
      this._localN.set(dlx * invDl, dly * invDl, dlz * invDl, dlw * invDl);
      penetration = radO - dl;
    }
    oMat.transformVector4(this._localN, this._worldN);
    nx = this._worldN.x; ny = this._worldN.y; nz = this._worldN.z; nw = this._worldN.w;
  } else if (ca.type === 'obb4d' || cb.type === 'obb4d') {
    // OBB4D vs OBB4D or OBB4D vs AABB4D using 4D SAT across the 8 face normals
    var matA = ca.type === 'obb4d' ? a.getRotationMatrix() : this._matA.identity();
    var matB = cb.type === 'obb4d' ? b.getRotationMatrix() : this._matB.identity();
    var ae = matA.elements;
    var be = matB.elements;
    var axes = this._axes;

    for (var ai = 0; ai < 4; ai++) {
      var ao = ai * 4;
      axes[ao] = ae[ao]; axes[ao + 1] = ae[ao + 1]; axes[ao + 2] = ae[ao + 2]; axes[ao + 3] = ae[ao + 3];
      axes[16 + ao] = be[ao]; axes[16 + ao + 1] = be[ao + 1]; axes[16 + ao + 2] = be[ao + 2]; axes[16 + ao + 3] = be[ao + 3];
    }

    this._heA[0] = ca.halfExtents.x; this._heA[1] = ca.halfExtents.y; this._heA[2] = ca.halfExtents.z; this._heA[3] = ca.halfExtents.w;
    this._heB[0] = cb.halfExtents.x; this._heB[1] = cb.halfExtents.y; this._heB[2] = cb.halfExtents.z; this._heB[3] = cb.halfExtents.w;

    var tX = b.position.x - a.position.x;
    var tY = b.position.y - a.position.y;
    var tZ = b.position.z - a.position.z;
    var tW = b.position.w - a.position.w;

    var minPen = Infinity;
    for (var k = 0; k < 8; k++) {
      var ko = k * 4;
      var ax = axes[ko], ay = axes[ko + 1], az = axes[ko + 2], aw = axes[ko + 3];

      var rA =
        this._heA[0] * Math.abs(ax * ae[0]  + ay * ae[1]  + az * ae[2]  + aw * ae[3]) +
        this._heA[1] * Math.abs(ax * ae[4]  + ay * ae[5]  + az * ae[6]  + aw * ae[7]) +
        this._heA[2] * Math.abs(ax * ae[8]  + ay * ae[9]  + az * ae[10] + aw * ae[11]) +
        this._heA[3] * Math.abs(ax * ae[12] + ay * ae[13] + az * ae[14] + aw * ae[15]);

      var rB =
        this._heB[0] * Math.abs(ax * be[0]  + ay * be[1]  + az * be[2]  + aw * be[3]) +
        this._heB[1] * Math.abs(ax * be[4]  + ay * be[5]  + az * be[6]  + aw * be[7]) +
        this._heB[2] * Math.abs(ax * be[8]  + ay * be[9]  + az * be[10] + aw * be[11]) +
        this._heB[3] * Math.abs(ax * be[12] + ay * be[13] + az * be[14] + aw * be[15]);

      var projT = tX * ax + tY * ay + tZ * az + tW * aw;
      var overlap = (rA + rB) - Math.abs(projT);
      if (overlap <= 0) return false;
      if (overlap < minPen) {
        minPen = overlap;
        var sgn = projT >= 0 ? 1 : -1;
        nx = ax * sgn; ny = ay * sgn; nz = az * sgn; nw = aw * sgn;
      }
    }
    penetration = minPen;
  } else {
    var sph = ca.type === 'hypersphere' ? a : b;
    var box = ca.type === 'aabb4d' ? a : b;
    var sc = sph.collider, bc = box.collider;
    var he = bc.halfExtents;

    var cx = Math.max(box.position.x - he.x, Math.min(sph.position.x, box.position.x + he.x));
    var cy = Math.max(box.position.y - he.y, Math.min(sph.position.y, box.position.y + he.y));
    var cz = Math.max(box.position.z - he.z, Math.min(sph.position.z, box.position.z + he.z));
    var cw = Math.max(box.position.w - he.w, Math.min(sph.position.w, box.position.w + he.w));

    var sdx = sph.position.x - cx;
    var sdy = sph.position.y - cy;
    var sdz = sph.position.z - cz;
    var sdw = sph.position.w - cw;
    var dSq = sdx * sdx + sdy * sdy + sdz * sdz + sdw * sdw;
    if (dSq >= sc.radius * sc.radius) return false;
    var d = Math.sqrt(dSq);
    var sign = (ca.type === 'hypersphere') ? -1 : 1;
    if (d < FW.EPSILON) {
      nx = 0; ny = sign; nz = 0; nw = 0;
      penetration = sc.radius;
    } else {
      var invD = sign / d;
      nx = sdx * invD; ny = sdy * invD; nz = sdz * invD; nw = sdw * invD;
      penetration = sc.radius - d;
    }
  }

  // Trigger colliders skip positional push-back and velocity impulse
  if (ca.isTrigger || cb.isTrigger) {
    if (typeof a.onTrigger === 'function') a.onTrigger(b);
    if (typeof b.onTrigger === 'function') b.onTrigger(a);
    a.emit('trigger', b);
    b.emit('trigger', a);
    return true;
  }

  var invMassA = ca.isStatic ? 0 : 1 / ca.mass;
  var invMassB = cb.isStatic ? 0 : 1 / cb.mass;
  var totalInvMass = invMassA + invMassB;
  if (totalInvMass <= 0) return false;

  // Positional push-back
  var corr = penetration / totalInvMass;
  a.position.x -= nx * corr * invMassA;
  a.position.y -= ny * corr * invMassA;
  a.position.z -= nz * corr * invMassA;
  a.position.w -= nw * corr * invMassA;

  b.position.x += nx * corr * invMassB;
  b.position.y += ny * corr * invMassB;
  b.position.z += nz * corr * invMassB;
  b.position.w += nw * corr * invMassB;

  // Impulse resolution
  var rvx = b.velocity.x - a.velocity.x;
  var rvy = b.velocity.y - a.velocity.y;
  var rvz = b.velocity.z - a.velocity.z;
  var rvw = b.velocity.w - a.velocity.w;
  var velAlongNormal = rvx * nx + rvy * ny + rvz * nz + rvw * nw;
  if (velAlongNormal <= 0) {
    var e = Math.min(ca.restitution, cb.restitution);
    var j = -(1 + e) * velAlongNormal / totalInvMass;

    a.velocity.x -= j * invMassA * nx;
    a.velocity.y -= j * invMassA * ny;
    a.velocity.z -= j * invMassA * nz;
    a.velocity.w -= j * invMassA * nw;

    b.velocity.x += j * invMassB * nx;
    b.velocity.y += j * invMassB * ny;
    b.velocity.z += j * invMassB * nz;
    b.velocity.w += j * invMassB * nw;
  }

  if (typeof a.onCollision === 'function') a.onCollision(b);
  if (typeof b.onCollision === 'function') b.onCollision(a);
  a.emit('collision', b);
  b.emit('collision', a);

  return true;
};

/**
 * Steps 4D gravity integration, registered GravityWell4D fields, and pairwise collision resolution.
 * @param {FW.Entity4D[]} entities
 * @param {number} dt
 * @param {number} [substeps=2]
 */
FW.Physics4D.prototype.step = function (entities, dt, substeps) {
  var steps = (substeps !== undefined && substeps >= 1) ? (substeps | 0) : 2;
  var subDt = dt / steps;
  var gx = this.gravity.x, gy = this.gravity.y, gz = this.gravity.z, gw = this.gravity.w;

  for (var s = 0; s < steps; s++) {
    for (var w = 0; w < this.gravityWells.length; w++) {
      this.gravityWells[w].apply(entities, subDt);
    }

    for (var i = 0; i < entities.length; i++) {
      var e = entities[i];
      if (!e.collider || e.collider.isStatic) continue;
      e.velocity.x += gx * subDt;
      e.velocity.y += gy * subDt;
      e.velocity.z += gz * subDt;
      e.velocity.w += gw * subDt;

      e.position.x += e.velocity.x * subDt;
      e.position.y += e.velocity.y * subDt;
      e.position.z += e.velocity.z * subDt;
      e.position.w += e.velocity.w * subDt;
    }

    for (var a = 0; a < entities.length; a++) {
      if (!entities[a].collider) continue;
      for (var b = a + 1; b < entities.length; b++) {
        if (!entities[b].collider) continue;
        this.resolvePair(entities[a], entities[b]);
      }
    }
  }
};

/**
 * Casts a 4D ray P(t) = origin + dir * t (0 <= t <= maxDistance) against all entities with colliders.
 * Supports hypersphere, aabb4d, and rotation-aware obb4d colliders.
 * @param {FW.Vector4} originVec4
 * @param {FW.Vector4} dirVec4
 * @param {number} maxDistance
 * @param {FW.Entity4D[]} entities
 * @param {FW.Entity4D} [ignoreEntity]
 * @returns {{entity:FW.Entity4D, distance:number, point:FW.Vector4, normal:FW.Vector4, deltaW:number}|null}
 */
FW.Physics4D.prototype.raycast4D = function (originVec4, dirVec4, maxDistance, entities, ignoreEntity) {
  var ox = originVec4.x, oy = originVec4.y, oz = originVec4.z, ow = originVec4.w;
  var dx = dirVec4.x, dy = dirVec4.y, dz = dirVec4.z, dw = dirVec4.w;
  var dirLen = Math.sqrt(dx * dx + dy * dy + dz * dz + dw * dw);
  if (dirLen < FW.EPSILON) return null;

  var invDirLen = 1 / dirLen;
  dx *= invDirLen;
  dy *= invDirLen;
  dz *= invDirLen;
  dw *= invDirLen;

  var closestT = (maxDistance !== undefined && maxDistance !== null) ? maxDistance : Infinity;
  var hitEntity = null;
  var hitNx = 0, hitNy = 0, hitNz = 0, hitNw = 0;

  for (var i = 0; i < entities.length; i++) {
    var ent = entities[i];
    if (!ent || ent === ignoreEntity || !ent.collider) continue;

    var col = ent.collider;
    var px = ent.position.x, py = ent.position.y, pz = ent.position.z, pw = ent.position.w;

    if (col.type === 'hypersphere') {
      var mx = ox - px;
      var my = oy - py;
      var mz = oz - pz;
      var mw = ow - pw;

      var b = mx * dx + my * dy + mz * dz + mw * dw;
      var c = (mx * mx + my * my + mz * mz + mw * mw) - col.radius * col.radius;
      var disc = b * b - c;
      if (disc < 0) continue;

      var sqrtDisc = Math.sqrt(disc);
      var t = -b - sqrtDisc;
      if (t < 0) {
        if (c <= 0) t = 0;
        else continue;
      }
      if (t > closestT) continue;

      closestT = t;
      hitEntity = ent;
      var hx = ox + dx * t - px;
      var hy = oy + dy * t - py;
      var hz = oz + dz * t - pz;
      var hw = ow + dw * t - pw;
      var hLen = Math.sqrt(hx * hx + hy * hy + hz * hz + hw * hw);
      if (hLen < FW.EPSILON) {
        hitNx = -dx; hitNy = -dy; hitNz = -dz; hitNw = -dw;
      } else {
        var invH = 1 / hLen;
        hitNx = hx * invH; hitNy = hy * invH; hitNz = hz * invH; hitNw = hw * invH;
      }
    } else if (col.type === 'aabb4d' || col.type === 'obb4d') {
      var he = col.halfExtents;
      var isOBB = col.type === 'obb4d';
      var rotMat = isOBB ? ent.getRotationMatrix() : null;
      var rox, roy, roz, row, rdx, rdy, rdz, rdw;

      if (isOBB) {
        this._diff.set(ox - px, oy - py, oz - pz, ow - pw);
        rotMat.transformVector4Transposed(this._diff, this._localP);
        this._diff.set(dx, dy, dz, dw);
        rotMat.transformVector4Transposed(this._diff, this._localDir);
        rox = this._localP.x; roy = this._localP.y; roz = this._localP.z; row = this._localP.w;
        rdx = this._localDir.x; rdy = this._localDir.y; rdz = this._localDir.z; rdw = this._localDir.w;
      } else {
        rox = ox - px; roy = oy - py; roz = oz - pz; row = ow - pw;
        rdx = dx; rdy = dy; rdz = dz; rdw = dw;
      }

      var tMin = 0;
      var tMax = closestT;
      var hitAxis = -1;
      var hitSign = 0;
      var missed = false;

      // X slab
      if (Math.abs(rdx) < FW.EPSILON) {
        if (rox < -he.x || rox > he.x) missed = true;
      } else {
        var invX = 1 / rdx;
        var tx1 = (-he.x - rox) * invX;
        var tx2 = (he.x - rox) * invX;
        var sx = -1;
        if (tx1 > tx2) { var tmpX = tx1; tx1 = tx2; tx2 = tmpX; sx = 1; }
        if (tx1 > tMin) { tMin = tx1; hitAxis = 0; hitSign = sx; }
        if (tx2 < tMax) { tMax = tx2; }
        if (tMin > tMax) missed = true;
      }
      if (missed) continue;

      // Y slab
      if (Math.abs(rdy) < FW.EPSILON) {
        if (roy < -he.y || roy > he.y) missed = true;
      } else {
        var invY = 1 / rdy;
        var ty1 = (-he.y - roy) * invY;
        var ty2 = (he.y - roy) * invY;
        var sy = -1;
        if (ty1 > ty2) { var tmpY = ty1; ty1 = ty2; ty2 = tmpY; sy = 1; }
        if (ty1 > tMin) { tMin = ty1; hitAxis = 1; hitSign = sy; }
        if (ty2 < tMax) { tMax = ty2; }
        if (tMin > tMax) missed = true;
      }
      if (missed) continue;

      // Z slab
      if (Math.abs(rdz) < FW.EPSILON) {
        if (roz < -he.z || roz > he.z) missed = true;
      } else {
        var invZ = 1 / rdz;
        var tz1 = (-he.z - roz) * invZ;
        var tz2 = (he.z - roz) * invZ;
        var sz = -1;
        if (tz1 > tz2) { var tmpZ = tz1; tz1 = tz2; tz2 = tmpZ; sz = 1; }
        if (tz1 > tMin) { tMin = tz1; hitAxis = 2; hitSign = sz; }
        if (tz2 < tMax) { tMax = tz2; }
        if (tMin > tMax) missed = true;
      }
      if (missed) continue;

      // W slab
      if (Math.abs(rdw) < FW.EPSILON) {
        if (row < -he.w || row > he.w) missed = true;
      } else {
        var invW = 1 / rdw;
        var tw1 = (-he.w - row) * invW;
        var tw2 = (he.w - row) * invW;
        var sw = -1;
        if (tw1 > tw2) { var tmpW = tw1; tw1 = tw2; tw2 = tmpW; sw = 1; }
        if (tw1 > tMin) { tMin = tw1; hitAxis = 3; hitSign = sw; }
        if (tw2 < tMax) { tMax = tw2; }
        if (tMin > tMax) missed = true;
      }
      if (missed || tMax < 0 || tMin > closestT) continue;

      closestT = tMin;
      hitEntity = ent;
      var lnx = 0, lny = 0, lnz = 0, lnw = 0;
      if (hitAxis === 0) lnx = hitSign;
      else if (hitAxis === 1) lny = hitSign;
      else if (hitAxis === 2) lnz = hitSign;
      else if (hitAxis === 3) lnw = hitSign;
      else {
        lnx = -rdx; lny = -rdy; lnz = -rdz; lnw = -rdw;
      }

      if (isOBB) {
        this._localN.set(lnx, lny, lnz, lnw);
        rotMat.transformVector4(this._localN, this._worldN);
        hitNx = this._worldN.x; hitNy = this._worldN.y; hitNz = this._worldN.z; hitNw = this._worldN.w;
      } else {
        hitNx = lnx; hitNy = lny; hitNz = lnz; hitNw = lnw;
      }
    }
  }

  if (!hitEntity) return null;

  var ptX = ox + dx * closestT;
  var ptY = oy + dy * closestT;
  var ptZ = oz + dz * closestT;
  var ptW = ow + dw * closestT;

  return {
    entity: hitEntity,
    distance: closestT,
    point: new FW.Vector4(ptX, ptY, ptZ, ptW),
    normal: new FW.Vector4(hitNx, hitNy, hitNz, hitNw),
    deltaW: ptW - ow
  };
};

/**
 * 4D Spatial Audio Engine using Web Audio API.
 * Computes 4D Euclidean distance attenuation (d_4D) and |deltaW| lowpass filtering.
 * @class
 */
FW.Audio4D = function Audio4D() {
  this.ctx = null;
  this.masterGain = null;
  this.maxDistance = 24;
  this.wCutoffScale = 1.8;
  this._unlocked = false;

  if (typeof window !== 'undefined') {
    var self = this;
    this._unlockHandler = function () { self.unlock(); };
    window.addEventListener('pointerdown', this._unlockHandler, { once: true, passive: true });
    window.addEventListener('keydown', this._unlockHandler, { once: true, passive: true });
  }
};

/**
 * Safely initializes and resumes the Web Audio API AudioContext.
 * @returns {boolean}
 */
FW.Audio4D.prototype.unlock = function () {
  if (typeof window === 'undefined') return false;
  var AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return false;
  if (!this.ctx) {
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.6;
    this.masterGain.connect(this.ctx.destination);
  }
  if (this.ctx.state === 'suspended') {
    this.ctx.resume().catch(function () {});
  }
  this._unlocked = true;
  return true;
};

/**
 * Plays a synthesized 4D spatialized tone with 4D distance attenuation and |deltaW| lowpass modulation.
 */
FW.Audio4D.prototype.playTone4D = function (sourcePos, listenerCam, options) {
  if (!this.ctx && !this.unlock()) return;
  if (this.ctx.state === 'suspended') return;

  var opts = options || {};
  var freq = opts.freq || 440;
  var duration = opts.duration || 0.25;
  var type = opts.type || 'sine';
  var volume = opts.volume !== undefined ? opts.volume : 0.4;

  var d4D = sourcePos.distanceTo(listenerCam.position);
  if (d4D >= this.maxDistance) return;

  var atten = Math.max(0, 1 - d4D / this.maxDistance);
  atten = atten * atten * volume;

  var deltaW = Math.abs(sourcePos.w - listenerCam.w);
  var cutoff = Math.max(180, 16000 * Math.exp(-deltaW * this.wCutoffScale));

  var now = this.ctx.currentTime;
  var osc = this.ctx.createOscillator();
  var filter = this.ctx.createBiquadFilter();
  var gain = this.ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, now);
  filter.Q.value = 1.2;

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, atten), now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(this.masterGain);

  osc.start(now);
  osc.stop(now + duration + 0.02);
};

/**
 * Releases the Web Audio API context and removes unlock listeners.
 */
FW.Audio4D.prototype.dispose = function () {
  if (typeof window !== 'undefined' && this._unlockHandler) {
    window.removeEventListener('pointerdown', this._unlockHandler);
    window.removeEventListener('keydown', this._unlockHandler);
    this._unlockHandler = null;
  }
  if (this.ctx && typeof this.ctx.close === 'function') {
    this.ctx.close().catch(function () {});
  }
  this.ctx = null;
  this.masterGain = null;
  this._unlocked = false;
};

/**
 * 2D Canvas W-Axis Radar displaying all scene objects' W-coordinates relative to the camera.
 * @class
 * @param {HTMLCanvasElement} canvas2D
 * @param {Object} [options]
 */
FW.WAxisRadar = function WAxisRadar(canvas2D, options) {
  var opts = options || {};
  this.canvas = canvas2D;
  this.ctx = canvas2D.getContext('2d');
  this.wRange = opts.wRange !== undefined ? opts.wRange : 6.0;
};

/**
 * Renders the W-axis radar onto the 2D canvas.
 */
FW.WAxisRadar.prototype.render = function (entities, camera4D) {
  var ctx = this.ctx;
  var w = this.canvas.width;
  var h = this.canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
  ctx.fillRect(0, 0, w, h);

  var cy = h * 0.5;
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(12, cy);
  ctx.lineTo(w - 12, cy);
  ctx.stroke();

  var camX = w * 0.5;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(camX, 6);
  ctx.lineTo(camX, h - 6);
  ctx.stroke();

  var usableW = w - 24;
  for (var i = 0; i < entities.length; i++) {
    var ent = entities[i];
    if (!ent.visible) continue;
    var dw = ent.position.w - camera4D.w;
    var norm = Math.max(-1, Math.min(1, dw / this.wRange));
    var px = camX + norm * (usableW * 0.5);
    var dist = Math.abs(dw);

    ctx.fillStyle = dw < -0.15 ? '#38bdf8' : (dw > 0.15 ? '#f472b6' : '#a7f3d0');
    var radius = dist < 0.5 ? 5 : 3.5;
    ctx.beginPath();
    ctx.arc(px, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.font = '10px monospace';
  ctx.fillText('W: ' + camera4D.w.toFixed(2), 8, 13);
};

/**
 * Built-in lightweight 4D Debug Overlay HUD displaying FPS, active tetrahedra,
 * rendered triangles, camera 4D coordinates (X, Y, Z, W), projection mode, and 6-plane angles.
 * @class
 * @param {FW.Game} game
 * @param {Object} [options]
 */
FW.DebugHUD4D = function DebugHUD4D(game, options) {
  var opts = options || {};
  this.game = game;
  this.container = opts.container || (typeof document !== 'undefined' ? document.body : null);
  this.refreshInterval = opts.refreshInterval !== undefined ? opts.refreshInterval : 0.12;
  this.visible = true;

  this._frameCount = 0;
  this._elapsed = 0;
  this._fps = 0;
  this._el = null;

  if (typeof document !== 'undefined' && this.container) {
    var el = document.createElement('pre');
    el.style.cssText = [
      'position:fixed',
      'top:10px',
      'left:10px',
      'z-index:99999',
      'margin:0',
      'padding:8px 10px',
      'background:rgba(8,12,22,0.82)',
      'color:#7dd3fc',
      'border:1px solid rgba(56,189,248,0.35)',
      'border-radius:6px',
      'font:11px/1.4 monospace',
      'pointer-events:none',
      'white-space:pre'
    ].join(';');
    this.container.appendChild(el);
    this._el = el;
  }
};

/**
 * Updates FPS counter and refreshes overlay text at `refreshInterval`.
 * @param {number} dtFrame Frame delta in seconds
 */
FW.DebugHUD4D.prototype.update = function (dtFrame) {
  this._frameCount++;
  this._elapsed += dtFrame;
  if (this._elapsed < this.refreshInterval) return;

  this._fps = Math.round(this._frameCount / this._elapsed);
  this._frameCount = 0;
  this._elapsed = 0;

  if (!this._el || !this.visible) return;
  var scene = this.game ? this.game.getCurrentScene() : null;
  var stats = this.game && this.game.renderer ? this.game.renderer.stats : { triangles: 0, activeTetrahedra: 0 };
  var cam = scene ? scene.camera : null;

  if (!cam) {
    this._el.textContent = 'Fourworld.js v' + FW.VERSION + ' | FPS: ' + this._fps;
    return;
  }

  var p = cam.position;
  var r = cam.rotation;
  this._el.textContent =
    'Fourworld v' + FW.VERSION + ' | FPS: ' + this._fps + ' | Mode: ' + cam.projectionMode + '\n' +
    'Tetras: ' + stats.activeTetrahedra + ' | Tris: ' + stats.triangles + '\n' +
    'Pos4D : (' + p.x.toFixed(2) + ', ' + p.y.toFixed(2) + ', ' + p.z.toFixed(2) + ', ' + p.w.toFixed(2) + ')\n' +
    'Rot6P : XY:' + r.xy.toFixed(2) + ' XZ:' + r.xz.toFixed(2) + ' YZ:' + r.yz.toFixed(2) +
    ' XW:' + r.xw.toFixed(2) + ' YW:' + r.yw.toFixed(2) + ' ZW:' + r.zw.toFixed(2);
};

/**
 * Toggles overlay visibility.
 * @param {boolean} visible
 */
FW.DebugHUD4D.prototype.setVisible = function (visible) {
  this.visible = !!visible;
  if (this._el) {
    this._el.style.display = this.visible ? 'block' : 'none';
  }
};

/**
 * Removes the debug HUD DOM element.
 */
FW.DebugHUD4D.prototype.dispose = function () {
  if (this._el && this._el.parentNode) {
    this._el.parentNode.removeChild(this._el);
  }
  this._el = null;
  this.game = null;
};

/**
 * Main Fourworld 4D Game Engine Loop.
 * Runs a fixed 60Hz physics/update accumulator and variable frame rendering with resize support,
 * plugin hooks, event emitter, DebugHUD4D integration, and full resource disposal (`dispose`).
 * @class
 * @param {HTMLCanvasElement} canvas
 * @param {Object} [options]
 */
FW.Game = function Game(canvas, options) {
  var opts = options || {};
  this.canvas = canvas;
  this.renderer = new FW.Renderer4D(canvas, opts);
  this.input = new FW.Input4D(canvas);
  this.physics = new FW.Physics4D(opts.gravity);
  this.audio = new FW.Audio4D();
  this.tweens = new FW.Tweens();
  this.debugHUD = null;

  this.fixedDelta = 1 / 60;
  this._scenes = [];
  this._running = false;
  this._rafId = 0;
  this._lastTime = 0;
  this._accumulator = 0;
  this._listeners = Object.create(null);

  if (opts.autoResize !== false && typeof window !== 'undefined') {
    var self = this;
    this._onResize = function () { self.resize(); };
    window.addEventListener('resize', this._onResize);
    this.resize();
  }

  for (var i = 0; i < FW._plugins.length; i++) {
    var plg = FW._plugins[i].plugin;
    if (plg && typeof plg.onGameInit === 'function') {
      plg.onGameInit(this);
    }
  }
};

FW.EventEmitter.mixin(FW.Game);

/**
 * Enables the built-in 4D Debug Overlay HUD in a single call.
 * @param {Object} [options]
 * @returns {FW.DebugHUD4D}
 */
FW.Game.prototype.enableDebugHUD = function (options) {
  if (!this.debugHUD) {
    this.debugHUD = new FW.DebugHUD4D(this, options);
  } else {
    this.debugHUD.setVisible(true);
  }
  return this.debugHUD;
};

/**
 * Synchronizes canvas dimensions and active scene camera aspect ratio.
 */
FW.Game.prototype.resize = function () {
  var dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
  var w = (this.canvas.clientWidth || this.canvas.width || 800) * dpr;
  var h = (this.canvas.clientHeight || this.canvas.height || 600) * dpr;
  this.renderer.setSize(w, h);
  var active = this.getCurrentScene();
  if (active && active.camera) {
    active.camera.aspect = w / Math.max(1, h);
  }
};

/**
 * Returns the currently active Scene4D.
 * @returns {FW.Scene4D|null}
 */
FW.Game.prototype.getCurrentScene = function () {
  return this._scenes.length > 0 ? this._scenes[this._scenes.length - 1] : null;
};

FW.Game.prototype._notifySceneEnter = function (scene) {
  scene.onEnter(this);
  for (var i = 0; i < FW._plugins.length; i++) {
    var plg = FW._plugins[i].plugin;
    if (plg && typeof plg.onSceneEnter === 'function') {
      plg.onSceneEnter(scene, this);
    }
  }
  this.emit('sceneEnter', scene);
};

/**
 * Replaces the current scene stack with a new Scene4D.
 * @param {FW.Scene4D} scene
 */
FW.Game.prototype.setScene = function (scene) {
  while (this._scenes.length > 0) {
    var old = this._scenes.pop();
    old.onExit(this);
  }
  this._scenes.push(scene);
  this.resize();
  this._notifySceneEnter(scene);
};

/**
 * Pushes a new Scene4D onto the scene stack.
 * @param {FW.Scene4D} scene
 */
FW.Game.prototype.pushScene = function (scene) {
  var prev = this.getCurrentScene();
  if (prev) prev.onExit(this);
  this._scenes.push(scene);
  this.resize();
  this._notifySceneEnter(scene);
};

/**
 * Pops the top Scene4D from the scene stack.
 */
FW.Game.prototype.popScene = function () {
  if (this._scenes.length === 0) return;
  var old = this._scenes.pop();
  old.onExit(this);
  var next = this.getCurrentScene();
  if (next) {
    this.resize();
    this._notifySceneEnter(next);
  }
};

/**
 * Starts the fixed-60Hz update + variable render loop.
 */
FW.Game.prototype.start = function () {
  if (this._running) return;
  this._running = true;
  this._lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  this._accumulator = 0;

  var self = this;
  var tick = function (now) {
    if (!self._running) return;
    var rawDt = Math.max(0.0001, (now - self._lastTime) * 0.001);
    var dt = Math.min(0.1, rawDt);
    self._lastTime = now;
    self._accumulator += dt;

    var scene = self.getCurrentScene();
    while (self._accumulator >= self.fixedDelta) {
      self.tweens.update(self.fixedDelta);
      if (scene) {
        self.physics.step(scene.entities, self.fixedDelta);
        scene.onUpdate(self.fixedDelta, self);
      }
      for (var i = 0; i < FW._plugins.length; i++) {
        var plg = FW._plugins[i].plugin;
        if (plg && typeof plg.onUpdate === 'function') {
          plg.onUpdate(self.fixedDelta, self);
        }
      }
      self._accumulator -= self.fixedDelta;
    }

    if (scene) {
      scene.onRender(self.renderer);
    }
    if (self.debugHUD) {
      self.debugHUD.update(rawDt);
    }
    self._rafId = requestAnimationFrame(tick);
  };
  this._rafId = requestAnimationFrame(tick);
  this.emit('start');
};

/**
 * Stops the game loop.
 */
FW.Game.prototype.stop = function () {
  this._running = false;
  if (this._rafId && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(this._rafId);
    this._rafId = 0;
  }
  this.emit('stop');
};

/**
 * Stops the game loop and releases all WebGL, Audio, Input, Scene, and DebugHUD resources.
 */
FW.Game.prototype.dispose = function () {
  this.stop();
  if (typeof window !== 'undefined' && this._onResize) {
    window.removeEventListener('resize', this._onResize);
    this._onResize = null;
  }
  while (this._scenes.length > 0) {
    var sc = this._scenes.pop();
    sc.onExit(this);
    if (typeof sc.dispose === 'function') sc.dispose();
  }
  if (this.debugHUD) {
    this.debugHUD.dispose();
    this.debugHUD = null;
  }
  if (this.tweens) this.tweens.clear();
  if (this.input && typeof this.input.dispose === 'function') this.input.dispose();
  if (this.audio && typeof this.audio.dispose === 'function') this.audio.dispose();
  if (this.renderer && typeof this.renderer.dispose === 'function') this.renderer.dispose();
  this.removeAllListeners();
};

// ============================================================================
// 8. 4D PROCEDURAL SOLID TEXTURES & HYPER-NORMAL PERTURBATION
// ============================================================================

FW.VERSION = '5.0.0';

/**
 * 4D Procedural Solid Texture Synthesizer (CPU & GLSL Shader Bridge).
 * Evaluates 4-dimensional spatial coordinates (x, y, z, w) directly without 2D UV distortion:
 * - 'simplex4D' / 'value4D' (4D smooth gradient/value noise & fBm strata)
 * - 'checker4D' (4D hypercube parity checkerboard across X, Y, Z, W)
 * - 'voronoi4D' (4D cellular crystal Voronoi distance & cell ID)
 * - 'wave4D' (4D hyperspherical/planar standing wave interference)
 * @class
 * @param {Object} [options]
 */
FW.HyperTexture4D = function HyperTexture4D(options) {
  var opts = options || {};
  this.type = opts.type || 'simplex4D'; // 'simplex4D' | 'checker4D' | 'voronoi4D' | 'wave4D'
  this.scale = opts.scale !== undefined ? opts.scale : 1.5;
  this.octaves = opts.octaves !== undefined ? Math.max(1, Math.min(6, opts.octaves | 0)) : 3;
  this.lacunarity = opts.lacunarity !== undefined ? opts.lacunarity : 2.05;
  this.gain = opts.gain !== undefined ? opts.gain : 0.5;
  this.bumpStrength = opts.bumpStrength !== undefined ? opts.bumpStrength : 0.45;
  this.wFlowSpeed = opts.wFlowSpeed !== undefined ? opts.wFlowSpeed : 0.0;
  this.wPhaseOffset = opts.wPhaseOffset !== undefined ? opts.wPhaseOffset : 0.0;
  this.secondaryColor = opts.secondaryColor ? opts.secondaryColor.slice() : [0.08, 0.14, 0.28];
  this.contrast = opts.contrast !== undefined ? opts.contrast : 1.25;
  this.seed = opts.seed !== undefined ? opts.seed : 13.37;
  this._time = 0;

  // Scratch output buffer for Zero-GC CPU gradient evaluation
  this._gradOut = new Float32Array(4);
};

/**
 * Maps texture type string to integer uniform ID for GLSL.
 * @returns {number}
 */
FW.HyperTexture4D.prototype.getTypeId = function () {
  switch (this.type) {
    case 'checker4D': return 1;
    case 'voronoi4D': return 2;
    case 'wave4D': return 3;
    case 'simplex4D':
    case 'value4D':
    default: return 0;
  }
};

/**
 * Advances internal phase animation along the W-axis (Zero-GC).
 * @param {number} dt
 */
FW.HyperTexture4D.prototype.update = function (dt) {
  if (this.wFlowSpeed !== 0) {
    this._time += dt * this.wFlowSpeed;
  }
};

function _hash4D(ix, iy, iz, iw, seed) {
  var h = ix * 127.1 + iy * 311.7 + iz * 74.7 + iw * 269.5 + seed * 19.19;
  var s = Math.sin(h) * 43758.5453123;
  return s - Math.floor(s);
}

function _fade4D(t) {
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

/**
 * Evaluates 4D smooth value/simplex-like lattice noise in [-1, 1] at (x, y, z, w) (Zero-GC).
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} w
 * @param {number} [seed=13.37]
 * @returns {number}
 */
FW.HyperTexture4D.noise4D = function (x, y, z, w, seed) {
  var sd = seed !== undefined ? seed : 13.37;
  var ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), iw = Math.floor(w);
  var fx = x - ix, fy = y - iy, fz = z - iz, fw = w - iw;
  var ux = _fade4D(fx), uy = _fade4D(fy), uz = _fade4D(fz), uw = _fade4D(fw);

  var c0000 = _hash4D(ix, iy, iz, iw, sd);
  var c1000 = _hash4D(ix + 1, iy, iz, iw, sd);
  var c0100 = _hash4D(ix, iy + 1, iz, iw, sd);
  var c1100 = _hash4D(ix + 1, iy + 1, iz, iw, sd);
  var c0010 = _hash4D(ix, iy, iz + 1, iw, sd);
  var c1010 = _hash4D(ix + 1, iy, iz + 1, iw, sd);
  var c0110 = _hash4D(ix, iy + 1, iz + 1, iw, sd);
  var c1110 = _hash4D(ix + 1, iy + 1, iz + 1, iw, sd);

  var c0001 = _hash4D(ix, iy, iz, iw + 1, sd);
  var c1001 = _hash4D(ix + 1, iy, iz, iw + 1, sd);
  var c0101 = _hash4D(ix, iy + 1, iz, iw + 1, sd);
  var c1101 = _hash4D(ix + 1, iy + 1, iz, iw + 1, sd);
  var c0011 = _hash4D(ix, iy, iz + 1, iw + 1, sd);
  var c1011 = _hash4D(ix + 1, iy, iz + 1, iw + 1, sd);
  var c0111 = _hash4D(ix, iy + 1, iz + 1, iw + 1, sd);
  var c1111 = _hash4D(ix + 1, iy + 1, iz + 1, iw + 1, sd);

  var x000 = c0000 + (c1000 - c0000) * ux;
  var x100 = c0100 + (c1100 - c0100) * ux;
  var x010 = c0010 + (c1010 - c0010) * ux;
  var x110 = c0110 + (c1110 - c0110) * ux;
  var x001 = c0001 + (c1001 - c0001) * ux;
  var x101 = c0101 + (c1101 - c0101) * ux;
  var x011 = c0011 + (c1011 - c0011) * ux;
  var x111 = c0111 + (c1111 - c0111) * ux;

  var y00 = x000 + (x100 - x000) * uy;
  var y10 = x010 + (x110 - x010) * uy;
  var y01 = x001 + (x101 - x001) * uy;
  var y11 = x011 + (x111 - x011) * uy;

  var z0 = y00 + (y10 - y00) * uz;
  var z1 = y01 + (y11 - y01) * uz;

  return (z0 + (z1 - z0) * uw) * 2.0 - 1.0;
};

/**
 * Evaluates 4D Hypercube Checkerboard parity in [0, 1] (Zero-GC).
 * Moving along W flips every 3D cubic cell between 0 and 1.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} w
 * @returns {number}
 */
FW.HyperTexture4D.checker4D = function (x, y, z, w) {
  var parity = (Math.floor(x) + Math.floor(y) + Math.floor(z) + Math.floor(w)) & 1;
  return parity === 0 ? 1.0 : 0.0;
};

/**
 * Evaluates 4D Cellular Crystal Voronoi distance F1 in [0, 1] across the 3^4 = 81 4D hyper-neighborhood (Zero-GC).
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} w
 * @param {number} [seed=13.37]
 * @returns {number}
 */
FW.HyperTexture4D.voronoi4D = function (x, y, z, w, seed) {
  var sd = seed !== undefined ? seed : 13.37;
  var ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), iw = Math.floor(w);
  var fx = x - ix, fy = y - iy, fz = z - iz, fw = w - iw;
  var minDistSq = 16.0;

  for (var dw = -1; dw <= 1; dw++) {
    for (var dz = -1; dz <= 1; dz++) {
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          var cx = ix + dx, cy = iy + dy, cz = iz + dz, cw = iw + dw;
          var rx = dx + _hash4D(cx, cy, cz, cw, sd) - fx;
          var ry = dy + _hash4D(cx, cy, cz, cw, sd + 17.3) - fy;
          var rz = dz + _hash4D(cx, cy, cz, cw, sd + 41.9) - fz;
          var rw = dw + _hash4D(cx, cy, cz, cw, sd + 73.1) - fw;
          var d2 = rx * rx + ry * ry + rz * rz + rw * rw;
          if (d2 < minDistSq) minDistSq = d2;
        }
      }
    }
  }
  return Math.min(1.0, Math.sqrt(minDistSq));
};

/**
 * Evaluates 4D Wave Interference pattern in [0, 1] (Zero-GC).
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} w
 * @returns {number}
 */
FW.HyperTexture4D.wave4D = function (x, y, z, w) {
  var r4 = Math.sqrt(x * x + y * y + z * z + w * w);
  var v = Math.sin(x * 3.14159265 + w * 2.2) * Math.cos(y * 3.14159265 - w * 1.7) +
          Math.sin(z * 3.14159265 + r4 * 2.5);
  return Math.max(0.0, Math.min(1.0, v * 0.25 + 0.5));
};

/**
 * Samples this HyperTexture4D at 4D world coordinates (x, y, z, w), returning scalar field in [0, 1] (Zero-GC).
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} w
 * @returns {number}
 */
FW.HyperTexture4D.prototype.sample = function (x, y, z, w) {
  var s = this.scale;
  var sx = x * s;
  var sy = y * s;
  var sz = z * s;
  var sw = (w + this.wPhaseOffset + this._time) * s;

  if (this.type === 'checker4D') {
    return FW.HyperTexture4D.checker4D(sx, sy, sz, sw);
  }
  if (this.type === 'voronoi4D') {
    return FW.HyperTexture4D.voronoi4D(sx, sy, sz, sw, this.seed);
  }
  if (this.type === 'wave4D') {
    return FW.HyperTexture4D.wave4D(sx, sy, sz, sw);
  }

  // fBm 4D noise
  var sum = 0.0;
  var amp = 0.5;
  var freq = 1.0;
  var norm = 0.0;
  for (var i = 0; i < this.octaves; i++) {
    sum += amp * (FW.HyperTexture4D.noise4D(sx * freq, sy * freq, sz * freq, sw * freq, this.seed + i * 31.7) * 0.5 + 0.5);
    norm += amp;
    amp *= this.gain;
    freq *= this.lacunarity;
  }
  var val = norm > 0 ? sum / norm : 0.5;
  val = (val - 0.5) * this.contrast + 0.5;
  return val < 0 ? 0 : (val > 1 ? 1 : val);
};

/**
 * Computes central-difference 4D scalar field gradient (df/dx, df/dy, df/dz, df/dw) for 4D bump/normal perturbation (Zero-GC).
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} w
 * @param {Float32Array} [outGrad4]
 * @returns {Float32Array}
 */
FW.HyperTexture4D.prototype.sampleGradient4D = function (x, y, z, w, outGrad4) {
  var out = outGrad4 || this._gradOut;
  var eps = 0.02 / Math.max(0.05, this.scale);
  var inv2Eps = 0.5 / eps;
  out[0] = (this.sample(x + eps, y, z, w) - this.sample(x - eps, y, z, w)) * inv2Eps;
  out[1] = (this.sample(x, y + eps, z, w) - this.sample(x, y - eps, z, w)) * inv2Eps;
  out[2] = (this.sample(x, y, z + eps, w) - this.sample(x, y, z - eps, w)) * inv2Eps;
  out[3] = (this.sample(x, y, z, w + eps) - this.sample(x, y, z, w - eps)) * inv2Eps;
  return out;
};

// Extend Material4D with 4D solid texture properties while maintaining 100% v4.0.0 compatibility
var _BaseMaterial4D = FW.Material4D;
FW.Material4D = function Material4D(options) {
  _BaseMaterial4D.call(this, options);
  var opts = options || {};
  this.hyperTexture = opts.hyperTexture || null;
  this.textureScale4D = opts.textureScale4D !== undefined
    ? opts.textureScale4D
    : (this.hyperTexture ? this.hyperTexture.scale : 1.5);
  this.bumpStrength4D = opts.bumpStrength4D !== undefined
    ? opts.bumpStrength4D
    : (this.hyperTexture ? this.hyperTexture.bumpStrength : 0.0);
  this.emissiveIntensity = opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : 0.0;
};
FW.Material4D.prototype = Object.create(_BaseMaterial4D.prototype);
FW.Material4D.prototype.constructor = FW.Material4D;

// Upgrade Renderer4D mesh shaders to support 4D procedural solid textures & 4D normal perturbation
var _BaseRendererInitShaders = FW.Renderer4D.prototype._initShaders;
FW.Renderer4D.prototype._initShaders = function () {
  _BaseRendererInitShaders.call(this);
  var gl = this.gl;

  if (this.meshProgram) {
    gl.deleteProgram(this.meshProgram);
  }

  var meshVS = [
    'precision highp float;',
    'attribute vec3 aPosition;',
    'attribute vec4 aNormal4D;',
    'attribute float aEdgeFactor;',
    'attribute float aDeltaW;',
    'uniform mat4 uViewProj;',
    'varying vec3 vWorldPos;',
    'varying vec4 vNormal4D;',
    'varying float vEdgeFactor;',
    'varying float vDeltaW;',
    'void main() {',
    '  vWorldPos = aPosition;',
    '  vNormal4D = aNormal4D;',
    '  vEdgeFactor = aEdgeFactor;',
    '  vDeltaW = aDeltaW;',
    '  gl_Position = uViewProj * vec4(aPosition, 1.0);',
    '}'
  ].join('\n');

  var meshFS = [
    'precision highp float;',
    'varying vec3 vWorldPos;',
    'varying vec4 vNormal4D;',
    'varying float vEdgeFactor;',
    'varying float vDeltaW;',
    'uniform vec3 uCameraPos;',
    'uniform float uSliceW;',
    'uniform vec4 uLightDir4D;',
    'uniform vec3 uBaseColor;',
    'uniform vec3 uCoolColor;',
    'uniform vec3 uWarmColor;',
    'uniform vec3 uRimColor;',
    'uniform float uRimPower;',
    'uniform float uRimIntensity;',
    'uniform float uWRange;',
    'uniform float uOpacity;',
    'uniform float uAmbient;',
    'uniform float uEmissive;',
    // 4D Procedural Solid Texture uniforms
    'uniform int uTexEnabled;',
    'uniform int uTexType;',
    'uniform float uTexScale4D;',
    'uniform float uBumpStrength4D;',
    'uniform float uTexPhaseW;',
    'uniform float uTexContrast;',
    'uniform float uTexSeed;',
    'uniform vec3 uTexSecondaryColor;',
    '',
    'float fwHash4(vec4 p) {',
    '  float h = dot(p, vec4(127.1, 311.7, 74.7, 269.5)) + uTexSeed * 19.19;',
    '  return fract(sin(h) * 43758.5453123);',
    '}',
    '',
    'float fwNoise4(vec4 p) {',
    '  vec4 i = floor(p);',
    '  vec4 f = fract(p);',
    '  vec4 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);',
    '  float n0000 = fwHash4(i + vec4(0.0, 0.0, 0.0, 0.0));',
    '  float n1000 = fwHash4(i + vec4(1.0, 0.0, 0.0, 0.0));',
    '  float n0100 = fwHash4(i + vec4(0.0, 1.0, 0.0, 0.0));',
    '  float n1100 = fwHash4(i + vec4(1.0, 1.0, 0.0, 0.0));',
    '  float n0010 = fwHash4(i + vec4(0.0, 0.0, 1.0, 0.0));',
    '  float n1010 = fwHash4(i + vec4(1.0, 0.0, 1.0, 0.0));',
    '  float n0110 = fwHash4(i + vec4(0.0, 1.0, 1.0, 0.0));',
    '  float n1110 = fwHash4(i + vec4(1.0, 1.0, 1.0, 0.0));',
    '  float n0001 = fwHash4(i + vec4(0.0, 0.0, 0.0, 1.0));',
    '  float n1001 = fwHash4(i + vec4(1.0, 0.0, 0.0, 1.0));',
    '  float n0101 = fwHash4(i + vec4(0.0, 1.0, 0.0, 1.0));',
    '  float n1101 = fwHash4(i + vec4(1.0, 1.0, 0.0, 1.0));',
    '  float n0011 = fwHash4(i + vec4(0.0, 0.0, 1.0, 1.0));',
    '  float n1011 = fwHash4(i + vec4(1.0, 0.0, 1.0, 1.0));',
    '  float n0111 = fwHash4(i + vec4(0.0, 1.0, 1.0, 1.0));',
    '  float n1111 = fwHash4(i + vec4(1.0, 1.0, 1.0, 1.0));',
    '  vec4 x0 = mix(vec4(n0000, n0100, n0010, n0110), vec4(n1000, n1100, n1010, n1110), u.x);',
    '  vec4 x1 = mix(vec4(n0001, n0101, n0011, n0111), vec4(n1001, n1101, n1011, n1111), u.x);',
    '  vec2 y0 = mix(x0.xz, x0.yw, u.y);',
    '  vec2 y1 = mix(x1.xz, x1.yw, u.y);',
    '  float z0 = mix(y0.x, y0.y, u.z);',
    '  float z1 = mix(y1.x, y1.y, u.z);',
    '  return mix(z0, z1, u.w);',
    '}',
    '',
    'float fwFbm4(vec4 p) {',
    '  float sum = 0.0;',
    '  float amp = 0.5;',
    '  vec4 q = p;',
    '  for (int i = 0; i < 3; i++) {',
    '    sum += amp * fwNoise4(q);',
    '    q = q * 2.05 + vec4(17.3, 31.1, 11.7, 23.9);',
    '    amp *= 0.5;',
    '  }',
    '  return clamp((sum / 0.875 - 0.5) * uTexContrast + 0.5, 0.0, 1.0);',
    '}',
    '',
    'float fwChecker4(vec4 p) {',
    '  vec4 c = floor(p);',
    '  float parity = mod(c.x + c.y + c.z + c.w, 2.0);',
    '  return 1.0 - abs(parity);',
    '}',
    '',
    'float fwVoronoi4(vec4 p) {',
    '  vec4 i = floor(p);',
    '  vec4 f = fract(p);',
    '  float minD = 8.0;',
    '  for (int dw = -1; dw <= 1; dw++) {',
    '    for (int dz = -1; dz <= 1; dz++) {',
    '      for (int dy = -1; dy <= 1; dy++) {',
    '        for (int dx = -1; dx <= 1; dx++) {',
    '          vec4 off = vec4(float(dx), float(dy), float(dz), float(dw));',
    '          vec4 cell = i + off;',
    '          vec4 rnd = vec4(',
    '            fwHash4(cell),',
    '            fwHash4(cell + vec4(17.3, 0.0, 0.0, 0.0)),',
    '            fwHash4(cell + vec4(0.0, 41.9, 0.0, 0.0)),',
    '            fwHash4(cell + vec4(0.0, 0.0, 73.1, 0.0))',
    '          );',
    '          vec4 diff = off + rnd - f;',
    '          minD = min(minD, dot(diff, diff));',
    '        }',
    '      }',
    '    }',
    '  }',
    '  return clamp(sqrt(minD), 0.0, 1.0);',
    '}',
    '',
    'float fwWave4(vec4 p) {',
    '  float r4 = length(p);',
    '  float v = sin(p.x * 3.14159265 + p.w * 2.2) * cos(p.y * 3.14159265 - p.w * 1.7) +',
    '            sin(p.z * 3.14159265 + r4 * 2.5);',
    '  return clamp(v * 0.25 + 0.5, 0.0, 1.0);',
    '}',
    '',
    'float evalHyperTex(vec4 p4) {',
    '  vec4 sp = (p4 + vec4(0.0, 0.0, 0.0, uTexPhaseW)) * uTexScale4D;',
    '  if (uTexType == 1) return fwChecker4(sp);',
    '  if (uTexType == 2) return fwVoronoi4(sp);',
    '  if (uTexType == 3) return fwWave4(sp);',
    '  return fwFbm4(sp);',
    '}',
    '',
    'void main() {',
    '  vec4 n4 = normalize(vNormal4D);',
    '  vec4 l4 = normalize(uLightDir4D);',
    '  float wNorm = clamp(vDeltaW / max(uWRange, 0.001), -1.0, 1.0);',
    '  vec3 spectral = wNorm < 0.0',
    '    ? mix(uBaseColor, uCoolColor, -wNorm)',
    '    : mix(uBaseColor, uWarmColor, wNorm);',
    '',
    '  if (uTexEnabled == 1) {',
    '    vec4 pos4 = vec4(vWorldPos, uSliceW + vDeltaW * 0.25);',
    '    float texVal = evalHyperTex(pos4);',
    '    spectral = mix(uTexSecondaryColor, spectral, texVal);',
    '    if (uBumpStrength4D > 0.0001) {',
    '      float eps = 0.035 / max(uTexScale4D, 0.1);',
    '      vec4 grad4 = vec4(',
    '        evalHyperTex(pos4 + vec4(eps, 0.0, 0.0, 0.0)) - texVal,',
    '        evalHyperTex(pos4 + vec4(0.0, eps, 0.0, 0.0)) - texVal,',
    '        evalHyperTex(pos4 + vec4(0.0, 0.0, eps, 0.0)) - texVal,',
    '        evalHyperTex(pos4 + vec4(0.0, 0.0, 0.0, eps)) - texVal',
    '      ) / eps;',
    '      n4 = normalize(n4 - grad4 * (uBumpStrength4D * 0.35));',
    '    }',
    '  }',
    '',
    '  float diff4D = max(dot(n4, l4), 0.0);',
    '  vec3 viewDir = normalize(uCameraPos - vWorldPos);',
    '  vec3 n3 = normalize(n4.xyz + vec3(0.0001));',
    '  float fresnel = pow(1.0 - clamp(abs(dot(viewDir, n3)), 0.0, 1.0), uRimPower);',
    '  float sliceEdge = pow(abs(vEdgeFactor - 0.5) * 2.0, 3.0) * 0.45;',
    '  vec3 lit = spectral * (uAmbient + diff4D * (1.0 - uAmbient));',
    '  vec3 glow = uRimColor * (fresnel * uRimIntensity + sliceEdge) + spectral * uEmissive;',
    '  gl_FragColor = vec4(lit + glow, uOpacity);',
    '}'
  ].join('\n');

  this.meshProgram = this._createProgram(meshVS, meshFS);
  this.meshLoc = {
    aPosition: gl.getAttribLocation(this.meshProgram, 'aPosition'),
    aNormal4D: gl.getAttribLocation(this.meshProgram, 'aNormal4D'),
    aEdgeFactor: gl.getAttribLocation(this.meshProgram, 'aEdgeFactor'),
    aDeltaW: gl.getAttribLocation(this.meshProgram, 'aDeltaW'),
    uViewProj: gl.getUniformLocation(this.meshProgram, 'uViewProj'),
    uCameraPos: gl.getUniformLocation(this.meshProgram, 'uCameraPos'),
    uSliceW: gl.getUniformLocation(this.meshProgram, 'uSliceW'),
    uLightDir4D: gl.getUniformLocation(this.meshProgram, 'uLightDir4D'),
    uBaseColor: gl.getUniformLocation(this.meshProgram, 'uBaseColor'),
    uCoolColor: gl.getUniformLocation(this.meshProgram, 'uCoolColor'),
    uWarmColor: gl.getUniformLocation(this.meshProgram, 'uWarmColor'),
    uRimColor: gl.getUniformLocation(this.meshProgram, 'uRimColor'),
    uRimPower: gl.getUniformLocation(this.meshProgram, 'uRimPower'),
    uRimIntensity: gl.getUniformLocation(this.meshProgram, 'uRimIntensity'),
    uWRange: gl.getUniformLocation(this.meshProgram, 'uWRange'),
    uOpacity: gl.getUniformLocation(this.meshProgram, 'uOpacity'),
    uAmbient: gl.getUniformLocation(this.meshProgram, 'uAmbient'),
    uEmissive: gl.getUniformLocation(this.meshProgram, 'uEmissive'),
    uTexEnabled: gl.getUniformLocation(this.meshProgram, 'uTexEnabled'),
    uTexType: gl.getUniformLocation(this.meshProgram, 'uTexType'),
    uTexScale4D: gl.getUniformLocation(this.meshProgram, 'uTexScale4D'),
    uBumpStrength4D: gl.getUniformLocation(this.meshProgram, 'uBumpStrength4D'),
    uTexPhaseW: gl.getUniformLocation(this.meshProgram, 'uTexPhaseW'),
    uTexContrast: gl.getUniformLocation(this.meshProgram, 'uTexContrast'),
    uTexSeed: gl.getUniformLocation(this.meshProgram, 'uTexSeed'),
    uTexSecondaryColor: gl.getUniformLocation(this.meshProgram, 'uTexSecondaryColor')
  };
  this._currentSliceW = 0;
};

var _BaseDrawSlicedMesh = FW.Renderer4D.prototype._drawSlicedMesh;
FW.Renderer4D.prototype._drawSlicedMesh = function (mat, vertCount, opacity) {
  var gl = this.gl;
  gl.uniform1f(this.meshLoc.uSliceW, this._currentSliceW || 0);
  gl.uniform1f(this.meshLoc.uEmissive, mat.emissiveIntensity || 0.0);

  var ht = mat.hyperTexture;
  if (ht) {
    gl.uniform1i(this.meshLoc.uTexEnabled, 1);
    gl.uniform1i(this.meshLoc.uTexType, ht.getTypeId());
    gl.uniform1f(this.meshLoc.uTexScale4D, mat.textureScale4D !== undefined ? mat.textureScale4D : ht.scale);
    gl.uniform1f(this.meshLoc.uBumpStrength4D, mat.bumpStrength4D !== undefined ? mat.bumpStrength4D : ht.bumpStrength);
    gl.uniform1f(this.meshLoc.uTexPhaseW, (ht.wPhaseOffset || 0) + (ht._time || 0));
    gl.uniform1f(this.meshLoc.uTexContrast, ht.contrast !== undefined ? ht.contrast : 1.25);
    gl.uniform1f(this.meshLoc.uTexSeed, ht.seed !== undefined ? ht.seed : 13.37);
    gl.uniform3fv(this.meshLoc.uTexSecondaryColor, ht.secondaryColor);
  } else {
    gl.uniform1i(this.meshLoc.uTexEnabled, 0);
  }

  _BaseDrawSlicedMesh.call(this, mat, vertCount, opacity);
};

// ============================================================================
// 9. 4D HYPERSPACE INSTANCED RENDERING (FW.InstancedPolytope4D)
// ============================================================================

/**
 * High-performance Zero-GC 4D Instanced Polytope Renderer.
 * Stores per-instance 4D position (x,y,z,w), 4D rotation (Rotor4D or Euler4D -> 4x4 matrix),
 * 4D scale (sx,sy,sz,sw), and spectral color tint (r,g,b) in Structure-of-Arrays (SoA) TypedArrays.
 * Performs per-instance 4D hyperplane culling against camera.w and batch-slices all intersecting
 * instances into a single dynamic VBO for a single WebGL draw call.
 * @class
 * @param {FW.Polytope} polytope Shared 4D polytope geometry
 * @param {FW.Material4D} [material] Shared 4D material
 * @param {number} [maxInstances=1024] Maximum instance capacity
 */
FW.InstancedPolytope4D = function InstancedPolytope4D(polytope, material, maxInstances) {
  this.polytope = polytope;
  this.material = material || new FW.Material4D();
  this.maxInstances = Math.max(1, maxInstances || 1024);
  this.count = this.maxInstances;
  this.visible = true;
  this.tag = '';
  this.isInstancedPolytope4D = true;

  // Root transform offset (optional group transform)
  this.position = new FW.Vector4(0, 0, 0, 0);
  this.rotation = new FW.Euler4D(0, 0, 0, 0, 0, 0);
  this.rotor = null;
  this.scale = new FW.Vector4(1, 1, 1, 1);
  this.velocity = new FW.Vector4(0, 0, 0, 0);
  this.collider = null;
  this._rotMatrix = new FW.Matrix4D();
  this._listeners = Object.create(null);

  // SoA TypedArrays for Zero-GC instance storage
  this.positions4D = new Float32Array(this.maxInstances * 4);
  this.rotations4D = new Float32Array(this.maxInstances * 16); // Column-major 4x4 SO(4) matrices
  this.scales4D = new Float32Array(this.maxInstances * 4);
  this.colors = new Float32Array(this.maxInstances * 3);
  this.activeFlags = new Uint8Array(this.maxInstances);

  for (var i = 0; i < this.maxInstances; i++) {
    var mOff = i * 16;
    this.rotations4D[mOff] = 1;
    this.rotations4D[mOff + 5] = 1;
    this.rotations4D[mOff + 10] = 1;
    this.rotations4D[mOff + 15] = 1;

    var sOff = i * 4;
    this.scales4D[sOff] = 1;
    this.scales4D[sOff + 1] = 1;
    this.scales4D[sOff + 2] = 1;
    this.scales4D[sOff + 3] = 1;

    var cOff = i * 3;
    this.colors[cOff] = 1;
    this.colors[cOff + 1] = 1;
    this.colors[cOff + 2] = 1;

    this.activeFlags[i] = 1;
  }

  // Zero-GC scratch objects for batch slicing
  this._scratchMat = new FW.Matrix4D();
  this._scratchGroupMat = new FW.Matrix4D();
  this._scratchCombinedMat = new FW.Matrix4D();
  this._scratchPos = new FW.Vector4();
  this._scratchScale = new FW.Vector4();
  this._scratchColor = [1, 1, 1];
};

FW.EventEmitter.mixin(FW.InstancedPolytope4D);

/**
 * Returns the group 4x4 rotation matrix.
 * @returns {FW.Matrix4D}
 */
FW.InstancedPolytope4D.prototype.getRotationMatrix = function () {
  if (this.rotor) {
    return this.rotor.toMatrix4D(this._rotMatrix);
  }
  return this._rotMatrix.fromEuler4D(this.rotation);
};

/**
 * Sets 4D position, 4D rotation (Rotor4D, Euler4D, or Matrix4D), and 4D scale for instance `index` (Zero-GC).
 * @param {number} index
 * @param {FW.Vector4} pos4
 * @param {FW.Rotor4D|FW.Euler4D|FW.Matrix4D|null} [rot4]
 * @param {FW.Vector4|null} [scale4]
 */
FW.InstancedPolytope4D.prototype.setTransform4DAt = function (index, pos4, rot4, scale4) {
  if (index < 0 || index >= this.maxInstances) return;
  var pOff = index * 4;
  if (pos4) {
    this.positions4D[pOff] = pos4.x;
    this.positions4D[pOff + 1] = pos4.y;
    this.positions4D[pOff + 2] = pos4.z;
    this.positions4D[pOff + 3] = pos4.w;
  }

  if (rot4) {
    if (rot4.elements) {
      this.rotations4D.set(rot4.elements, index * 16);
    } else if (typeof rot4.toMatrix4D === 'function') {
      rot4.toMatrix4D(this._scratchMat);
      this.rotations4D.set(this._scratchMat.elements, index * 16);
    }
  }

  if (scale4) {
    this.scales4D[pOff] = scale4.x;
    this.scales4D[pOff + 1] = scale4.y;
    this.scales4D[pOff + 2] = scale4.z;
    this.scales4D[pOff + 3] = scale4.w;
  }
};

/**
 * Sets per-instance RGB spectral color multiplier (Zero-GC).
 * @param {number} index
 * @param {number[]|Float32Array|{r:number,g:number,b:number}} color
 */
FW.InstancedPolytope4D.prototype.setColorAt = function (index, color) {
  if (index < 0 || index >= this.maxInstances || !color) return;
  var cOff = index * 3;
  if (Array.isArray(color) || ArrayBuffer.isView(color)) {
    this.colors[cOff] = color[0];
    this.colors[cOff + 1] = color[1];
    this.colors[cOff + 2] = color[2];
  } else {
    this.colors[cOff] = color.r !== undefined ? color.r : 1;
    this.colors[cOff + 1] = color.g !== undefined ? color.g : 1;
    this.colors[cOff + 2] = color.b !== undefined ? color.b : 1;
  }
};

/**
 * Enables or disables rendering of an individual instance.
 * @param {number} index
 * @param {boolean} active
 */
FW.InstancedPolytope4D.prototype.setActiveAt = function (index, active) {
  if (index >= 0 && index < this.maxInstances) {
    this.activeFlags[index] = active ? 1 : 0;
  }
};

/**
 * Reads instance `index` 4D position into `outVec4` (Zero-GC).
 * @param {number} index
 * @param {FW.Vector4} outVec4
 * @returns {FW.Vector4}
 */
FW.InstancedPolytope4D.prototype.getPositionAt = function (index, outVec4) {
  var pOff = index * 4;
  return outVec4.set(
    this.positions4D[pOff],
    this.positions4D[pOff + 1],
    this.positions4D[pOff + 2],
    this.positions4D[pOff + 3]
  );
};

/**
 * Releases typed array references and listeners.
 */
FW.InstancedPolytope4D.prototype.dispose = function () {
  this.positions4D = null;
  this.rotations4D = null;
  this.scales4D = null;
  this.colors = null;
  this.activeFlags = null;
  this.removeAllListeners();
};

/**
 * Batch-slices all hyperplane-intersecting instances of an InstancedPolytope4D
 * into a single dynamic VBO and renders them in 1 WebGL draw call (Zero-GC).
 * @param {FW.InstancedPolytope4D} instanced
 * @param {FW.Camera4D} camera
 */
FW.Renderer4D.prototype.renderInstancedPolytope = function (instanced, camera) {
  if (this.contextLost || !instanced || !instanced.visible || !instanced.polytope) return;

  var poly = instanced.polytope;
  var mat = instanced.material || this.defaultMaterial;
  var activeCount = Math.min(instanced.count, instanced.maxInstances);
  if (activeCount <= 0) return;

  var camPos = camera.getEffectivePosition();
  var sliceN = camera.getSliceNormal();
  var nxS = sliceN.x, nyS = sliceN.y, nzS = sliceN.z, nwS = sliceN.w;
  var isPersp4D = camera.projectionMode === 'perspective4D';

  var posArr = instanced.positions4D;
  var rotArr = instanced.rotations4D;
  var sclArr = instanced.scales4D;
  var colArr = instanced.colors;
  var flags = instanced.activeFlags;

  var gPos = instanced.position;
  var gScl = instanced.scale;
  var gRot = instanced.getRotationMatrix();
  var gm = gRot.elements;
  var hasGroupRot = !(
    gm[0] === 1 && gm[5] === 1 && gm[10] === 1 && gm[15] === 1 &&
    gm[1] === 0 && gm[2] === 0 && gm[3] === 0 && gm[4] === 0 &&
    gm[6] === 0 && gm[7] === 0 && gm[8] === 0 && gm[9] === 0 &&
    gm[11] === 0 && gm[12] === 0 && gm[13] === 0 && gm[14] === 0
  );

  var baseR = poly.boundingRadius4D;
  var maxGroupScale = Math.max(Math.abs(gScl.x), Math.abs(gScl.y), Math.abs(gScl.z), Math.abs(gScl.w));

  var slicer = this.slicer;
  slicer.begin();
  var floatStride = slicer.stride;

  var scratchMat = instanced._scratchMat;
  var combinedMat = instanced._scratchCombinedMat;
  var scratchPos = instanced._scratchPos;
  var scratchScale = instanced._scratchScale;

  var visibleInstances = 0;

  for (var i = 0; i < activeCount; i++) {
    if (!flags[i]) continue;
    var o4 = i * 4;

    var lx = posArr[o4] * gScl.x;
    var ly = posArr[o4 + 1] * gScl.y;
    var lz = posArr[o4 + 2] * gScl.z;
    var lw = posArr[o4 + 3] * gScl.w;

    var wx, wy, wz, ww;
    if (hasGroupRot) {
      wx = gm[0] * lx + gm[4] * ly + gm[8] * lz  + gm[12] * lw + gPos.x;
      wy = gm[1] * lx + gm[5] * ly + gm[9] * lz  + gm[13] * lw + gPos.y;
      wz = gm[2] * lx + gm[6] * ly + gm[10] * lz + gm[14] * lw + gPos.z;
      ww = gm[3] * lx + gm[7] * ly + gm[11] * lz + gm[15] * lw + gPos.w;
    } else {
      wx = lx + gPos.x;
      wy = ly + gPos.y;
      wz = lz + gPos.z;
      ww = lw + gPos.w;
    }

    var sx = sclArr[o4] * gScl.x;
    var sy = sclArr[o4 + 1] * gScl.y;
    var sz = sclArr[o4 + 2] * gScl.z;
    var sw = sclArr[o4 + 3] * gScl.w;
    var instMaxScale = Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz), Math.abs(sw));
    var boundR = baseR * Math.max(instMaxScale, maxGroupScale * 0.0001);

    // Per-instance 4D hyperplane culling prior to slicing
    if (!isPersp4D) {
      var centerDW = (wx - camPos.x) * nxS + (wy - camPos.y) * nyS + (wz - camPos.z) * nzS + (ww - camPos.w) * nwS;
      if (Math.abs(centerDW) > boundR) continue;
    }

    scratchPos.set(wx, wy, wz, ww);
    scratchScale.set(sx, sy, sz, sw);
    scratchMat.elements.set(rotArr.subarray(i * 16, i * 16 + 16));

    var useMat = hasGroupRot ? combinedMat.multiplyMatrices(gRot, scratchMat) : scratchMat;
    var vStart = slicer.vertexCount;
    var addedVerts = slicer.slicePolytope(poly, useMat, scratchPos, scratchScale, camera);

    if (addedVerts > 0) {
      visibleInstances++;
      this.stats.activeTetrahedra += poly.tetraCount;
      // Modulate per-vertex deltaW subtly by instance color tint luminance so spectral variation persists in 1 draw call
      var cOff = i * 3;
      var tintShift = ((colArr[cOff] - colArr[cOff + 2]) * 0.35) * mat.wRange;
      if (tintShift !== 0) {
        var vBuf = slicer.vertexBuffer;
        var vEnd = vStart + addedVerts;
        for (var vi = vStart; vi < vEnd; vi++) {
          vBuf[vi * floatStride + 8] += tintShift;
        }
      }
    }
  }

  var totalVerts = slicer.vertexCount;
  if (totalVerts === 0) return;

  var gl = this.gl;
  var vp = camera.getViewProjectionMatrix();
  gl.useProgram(this.meshProgram);
  gl.uniformMatrix4fv(this.meshLoc.uViewProj, false, vp.elements);
  gl.uniform3f(this.meshLoc.uCameraPos, camPos.x, camPos.y, camPos.z);
  gl.uniform4f(
    this.meshLoc.uLightDir4D,
    this.lightDir4D.x, this.lightDir4D.y, this.lightDir4D.z, this.lightDir4D.w
  );

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(mat.opacity >= 0.999);

  var byteStride = floatStride * 4;
  gl.bindBuffer(gl.ARRAY_BUFFER, this.meshVBO);
  gl.enableVertexAttribArray(this.meshLoc.aPosition);
  gl.vertexAttribPointer(this.meshLoc.aPosition, 3, gl.FLOAT, false, byteStride, 0);
  gl.enableVertexAttribArray(this.meshLoc.aNormal4D);
  gl.vertexAttribPointer(this.meshLoc.aNormal4D, 4, gl.FLOAT, false, byteStride, 3 * 4);
  gl.enableVertexAttribArray(this.meshLoc.aEdgeFactor);
  gl.vertexAttribPointer(this.meshLoc.aEdgeFactor, 1, gl.FLOAT, false, byteStride, 7 * 4);
  gl.enableVertexAttribArray(this.meshLoc.aDeltaW);
  gl.vertexAttribPointer(this.meshLoc.aDeltaW, 1, gl.FLOAT, false, byteStride, 8 * 4);

  // Single WebGL draw call for all visible 4D instances
  this._drawSlicedMesh(mat, totalVerts, mat.opacity);
  gl.depthMask(true);
};

// Integrate InstancedPolytope4D into Renderer4D.renderObjects & Scene4D seamlessly
var _BaseRenderObjects = FW.Renderer4D.prototype.renderObjects;
FW.Renderer4D.prototype.renderObjects = function (objects, camera) {
  this._currentSliceW = camera ? camera.getEffectivePosition().w : 0;
  _BaseRenderObjects.call(this, objects, camera);
  for (var i = 0; i < objects.length; i++) {
    if (objects[i] && objects[i].isInstancedPolytope4D) {
      this.renderInstancedPolytope(objects[i], camera);
    }
  }
};

// ============================================================================
// 10. 4D SKELETAL ANIMATION & SO(4) SKINNING
// ============================================================================

/**
 * 4D Affine Transform Matrix (5x5 homogeneous representation stored as 4x4 linear basis + 4D translation).
 * Supports exact 4D rigid/TRS composition, inversion, and 4D point/vector transformation without GC.
 * @class
 */
FW.AffineTransform4D = function AffineTransform4D() {
  this.linear = new FW.Matrix4D(); // 4x4 column-major linear part (rotation * scale)
  this.translation = new FW.Vector4(0, 0, 0, 0);
};

/**
 * Resets to 4D identity affine transform.
 * @returns {FW.AffineTransform4D}
 */
FW.AffineTransform4D.prototype.identity = function () {
  this.linear.identity();
  this.translation.set(0, 0, 0, 0);
  return this;
};

/**
 * Copies from another AffineTransform4D.
 * @param {FW.AffineTransform4D} src
 * @returns {FW.AffineTransform4D}
 */
FW.AffineTransform4D.prototype.copy = function (src) {
  this.linear.copy(src.linear);
  this.translation.copy(src.translation);
  return this;
};

/**
 * Composes this = A * B in 4D affine space:
 * L = L_A * L_B,  t = L_A * t_B + t_A (Zero-GC).
 * @param {FW.AffineTransform4D} a
 * @param {FW.AffineTransform4D} b
 * @returns {FW.AffineTransform4D}
 */
FW.AffineTransform4D.prototype.multiplyAffines = function (a, b) {
  var ae = a.linear.elements;
  var bx = b.translation.x, by = b.translation.y, bz = b.translation.z, bw = b.translation.w;
  var tx = ae[0] * bx + ae[4] * by + ae[8] * bz  + ae[12] * bw + a.translation.x;
  var ty = ae[1] * bx + ae[5] * by + ae[9] * bz  + ae[13] * bw + a.translation.y;
  var tz = ae[2] * bx + ae[6] * by + ae[10] * bz + ae[14] * bw + a.translation.z;
  var tw = ae[3] * bx + ae[7] * by + ae[11] * bz + ae[15] * bw + a.translation.w;
  this.linear.multiplyMatrices(a.linear, b.linear);
  this.translation.set(tx, ty, tz, tw);
  return this;
};

/**
 * Builds this affine transform from 4D position, Rotor4D, and 4D scale (Zero-GC).
 * @param {FW.Vector4} pos
 * @param {FW.Rotor4D} rotor
 * @param {FW.Vector4} scale
 * @returns {FW.AffineTransform4D}
 */
FW.AffineTransform4D.prototype.compose = function (pos, rotor, scale) {
  rotor.toMatrix4D(this.linear);
  var e = this.linear.elements;
  var sx = scale.x, sy = scale.y, sz = scale.z, sw = scale.w;
  e[0] *= sx; e[1] *= sx; e[2] *= sx; e[3] *= sx;
  e[4] *= sy; e[5] *= sy; e[6] *= sy; e[7] *= sy;
  e[8] *= sz; e[9] *= sz; e[10] *= sz; e[11] *= sz;
  e[12] *= sw; e[13] *= sw; e[14] *= sw; e[15] *= sw;
  this.translation.copy(pos);
  return this;
};

/**
 * Computes the exact inverse of this 4D affine transform via Gauss-Jordan elimination on the 4x4 linear block (Zero-GC).
 * @param {FW.AffineTransform4D} [out]
 * @returns {FW.AffineTransform4D}
 */
FW.AffineTransform4D.prototype.invert = function (out) {
  var res = out || this;
  var m = this.linear.elements;
  var inv = res.linear.elements;

  var m00 = m[0],  m01 = m[4],  m02 = m[8],  m03 = m[12];
  var m10 = m[1],  m11 = m[5],  m12 = m[9],  m13 = m[13];
  var m20 = m[2],  m21 = m[6],  m22 = m[10], m23 = m[14];
  var m30 = m[3],  m31 = m[7],  m32 = m[11], m33 = m[15];

  var b00 = m00 * m11 - m10 * m01;
  var b01 = m00 * m21 - m20 * m01;
  var b02 = m00 * m31 - m30 * m01;
  var b03 = m10 * m21 - m20 * m11;
  var b04 = m10 * m31 - m30 * m11;
  var b05 = m20 * m31 - m30 * m21;
  var b06 = m02 * m13 - m12 * m03;
  var b07 = m02 * m23 - m22 * m03;
  var b08 = m02 * m33 - m32 * m03;
  var b09 = m12 * m23 - m22 * m13;
  var b10 = m12 * m33 - m32 * m13;
  var b11 = m22 * m33 - m32 * m23;

  var det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (Math.abs(det) < 1e-12) {
    return res.identity();
  }
  var invDet = 1.0 / det;

  inv[0]  = ( m11 * b11 - m21 * b10 + m31 * b09) * invDet;
  inv[1]  = (-m10 * b11 + m20 * b10 - m30 * b09) * invDet;
  inv[2]  = ( m13 * b05 - m23 * b04 + m33 * b03) * invDet;
  inv[3]  = (-m12 * b05 + m22 * b04 - m32 * b03) * invDet;
  inv[4]  = (-m01 * b11 + m21 * b08 - m31 * b07) * invDet;
  inv[5]  = ( m00 * b11 - m20 * b08 + m30 * b07) * invDet;
  inv[6]  = (-m03 * b05 + m23 * b02 - m33 * b01) * invDet;
  inv[7]  = ( m02 * b05 - m22 * b02 + m32 * b01) * invDet;
  inv[8]  = ( m01 * b10 - m11 * b08 + m31 * b06) * invDet;
  inv[9]  = (-m00 * b10 + m10 * b08 - m30 * b06) * invDet;
  inv[10] = ( m03 * b04 - m13 * b02 + m33 * b00) * invDet;
  inv[11] = (-m02 * b04 + m12 * b02 - m32 * b00) * invDet;
  inv[12] = (-m01 * b09 + m11 * b07 - m21 * b06) * invDet;
  inv[13] = ( m00 * b09 - m10 * b07 + m20 * b06) * invDet;
  inv[14] = (-m03 * b03 + m13 * b01 - m23 * b00) * invDet;
  inv[15] = ( m02 * b03 - m12 * b01 + m22 * b00) * invDet;

  var tx = this.translation.x, ty = this.translation.y, tz = this.translation.z, tw = this.translation.w;
  res.translation.set(
    -(inv[0] * tx + inv[4] * ty + inv[8] * tz  + inv[12] * tw),
    -(inv[1] * tx + inv[5] * ty + inv[9] * tz  + inv[13] * tw),
    -(inv[2] * tx + inv[6] * ty + inv[10] * tz + inv[14] * tw),
    -(inv[3] * tx + inv[7] * ty + inv[11] * tz + inv[15] * tw)
  );
  return res;
};

/**
 * 4D Skeletal Joint (Bone4D) supporting 4D translation, SO(4) Rotor4D rotation across all 6 planes
 * (XY, XZ, YZ, XW, YW, ZW), and 4D anisotropic scale.
 * @class
 * @param {string} name
 * @param {number} [parentIndex=-1]
 * @param {Object} [options]
 */
FW.Bone4D = function Bone4D(name, parentIndex, options) {
  var opts = options || {};
  this.name = name || 'bone4d';
  this.parentIndex = parentIndex !== undefined ? parentIndex : -1;
  this.position = opts.position ? opts.position.clone() : new FW.Vector4(0, 0, 0, 0);
  this.rotor = opts.rotor ? opts.rotor.clone() : new FW.Rotor4D();
  if (opts.rotation) {
    this.rotor.fromEuler4D(opts.rotation);
  }
  this.scale = opts.scale ? opts.scale.clone() : new FW.Vector4(1, 1, 1, 1);

  // Rest pose storage for additive/reset operations
  this.bindPosition = this.position.clone();
  this.bindRotor = this.rotor.clone();
  this.bindScale = this.scale.clone();

  // 4D Affine matrices (linear 4x4 + translation 4D) & exposed Matrix4D aliases
  this.localTransform4D = new FW.AffineTransform4D();
  this.worldTransform4D = new FW.AffineTransform4D();
  this.inverseBindTransform4D = new FW.AffineTransform4D();
  this.skinTransform4D = new FW.AffineTransform4D();

  this.localMatrix4D = this.localTransform4D.linear;
  this.worldMatrix4D = this.worldTransform4D.linear;
  this.inverseBindMatrix4D = this.inverseBindTransform4D.linear;
};

/**
 * Resets this bone's local pose back to its bind pose (Zero-GC).
 * @returns {FW.Bone4D}
 */
FW.Bone4D.prototype.resetToBindPose = function () {
  this.position.copy(this.bindPosition);
  this.rotor.copy(this.bindRotor);
  this.scale.copy(this.bindScale);
  return this;
};

/**
 * 4D Skeleton Hierarchy managing Forward Kinematics (FK) and Zero-GC skinning matrix computation.
 * @class
 * @param {FW.Bone4D[]} [bones]
 */
FW.Skeleton4D = function Skeleton4D(bones) {
  this.bones = bones ? bones.slice() : [];
  this._boneMap = Object.create(null);
  for (var i = 0; i < this.bones.length; i++) {
    this._boneMap[this.bones[i].name] = i;
  }
  if (this.bones.length > 0) {
    this.computeBindPose();
  }
};

/**
 * Adds a Bone4D to the skeleton and returns its index.
 * @param {FW.Bone4D} bone
 * @returns {number}
 */
FW.Skeleton4D.prototype.addBone = function (bone) {
  var idx = this.bones.length;
  this.bones.push(bone);
  this._boneMap[bone.name] = idx;
  return idx;
};

/**
 * Finds a Bone4D by name.
 * @param {string} name
 * @returns {FW.Bone4D|null}
 */
FW.Skeleton4D.prototype.getBoneByName = function (name) {
  var idx = this._boneMap[name];
  return idx !== undefined ? this.bones[idx] : null;
};

/**
 * Returns the index of a bone by name, or -1 if not found.
 * @param {string} name
 * @returns {number}
 */
FW.Skeleton4D.prototype.getBoneIndex = function (name) {
  var idx = this._boneMap[name];
  return idx !== undefined ? idx : -1;
};

/**
 * Captures the current pose as the skeleton's bind pose and computes all `inverseBindTransform4D` matrices.
 */
FW.Skeleton4D.prototype.computeBindPose = function () {
  for (var i = 0; i < this.bones.length; i++) {
    var b = this.bones[i];
    b.bindPosition.copy(b.position);
    b.bindRotor.copy(b.rotor);
    b.bindScale.copy(b.scale);
  }
  this.update();
  for (var j = 0; j < this.bones.length; j++) {
    var bone = this.bones[j];
    bone.worldTransform4D.invert(bone.inverseBindTransform4D);
    bone.skinTransform4D.identity();
  }
};

/**
 * Evaluates 4D Forward Kinematics (FK) across the entire bone hierarchy and updates
 * `skinTransform4D = worldTransform4D * inverseBindTransform4D` for every bone (Zero-GC).
 */
FW.Skeleton4D.prototype.update = function () {
  var bones = this.bones;
  for (var i = 0; i < bones.length; i++) {
    var bone = bones[i];
    bone.localTransform4D.compose(bone.position, bone.rotor, bone.scale);
    if (bone.parentIndex >= 0 && bone.parentIndex < i) {
      bone.worldTransform4D.multiplyAffines(bones[bone.parentIndex].worldTransform4D, bone.localTransform4D);
    } else {
      bone.worldTransform4D.copy(bone.localTransform4D);
    }
    bone.skinTransform4D.multiplyAffines(bone.worldTransform4D, bone.inverseBindTransform4D);
  }
};

/**
 * 4D Keyframe Animation Clip storing sorted keyframe tracks for 4D bone positions (Vector4),
 * SO(4) rotations (Rotor4D), and 4D scales (Vector4).
 * @class
 * @param {string} name
 * @param {number} duration Seconds
 * @param {Array<Object>} [tracks]
 */
FW.AnimationClip4D = function AnimationClip4D(name, duration, tracks) {
  this.name = name || 'clip4d';
  this.duration = Math.max(0.0001, duration || 1.0);
  this.tracks = tracks ? tracks.slice() : [];
};

/**
 * Adds a bone animation track to this clip.
 * Each keyframe may contain `{ time, position?: Vector4, rotor?: Rotor4D, rotation?: Euler4D, scale?: Vector4 }`.
 * @param {string} boneName
 * @param {Array<Object>} keyframes
 * @returns {FW.AnimationClip4D}
 */
FW.AnimationClip4D.prototype.addTrack = function (boneName, keyframes) {
  var sorted = keyframes.slice().sort(function (a, b) { return a.time - b.time; });
  var normalized = new Array(sorted.length);
  for (var i = 0; i < sorted.length; i++) {
    var kf = sorted[i];
    var rot = null;
    if (kf.rotor) {
      rot = kf.rotor.clone();
    } else if (kf.rotation) {
      rot = new FW.Rotor4D().fromEuler4D(kf.rotation);
    }
    normalized[i] = {
      time: kf.time,
      position: kf.position ? kf.position.clone() : null,
      rotor: rot,
      scale: kf.scale ? kf.scale.clone() : null
    };
  }
  this.tracks.push({
    boneName: boneName,
    keyframes: normalized
  });
  return this;
};

/**
 * 4D Skeletal Animation Mixer with SO(4) Rotor4D SLERP interpolation and smooth cross-fade blending.
 * @class
 * @param {FW.Skeleton4D} skeleton
 */
FW.AnimationMixer4D = function AnimationMixer4D(skeleton) {
  this.skeleton = skeleton;
  this.clips = Object.create(null);
  this._actions = Object.create(null);
  this._activeList = [];

  // Zero-GC scratch variables
  this._scratchPos = new FW.Vector4();
  this._scratchRot = new FW.Rotor4D();
  this._scratchScale = new FW.Vector4();
  this._blendPos = null;
  this._blendRot = null;
  this._blendScale = null;
  this._blendWeightSum = null;
  this._ensureBlendBuffers();
};

FW.AnimationMixer4D.prototype._ensureBlendBuffers = function () {
  var count = this.skeleton ? this.skeleton.bones.length : 0;
  if (!this._blendPos || this._blendPos.length < count) {
    this._blendPos = new Array(count);
    this._blendRot = new Array(count);
    this._blendScale = new Array(count);
    this._blendWeightSum = new Float32Array(count);
    for (var i = 0; i < count; i++) {
      this._blendPos[i] = new FW.Vector4();
      this._blendRot[i] = new FW.Rotor4D();
      this._blendScale[i] = new FW.Vector4(1, 1, 1, 1);
    }
  }
};

/**
 * Registers an AnimationClip4D with this mixer.
 * @param {FW.AnimationClip4D} clip
 * @returns {FW.AnimationMixer4D}
 */
FW.AnimationMixer4D.prototype.addClip = function (clip) {
  this.clips[clip.name] = clip;
  var boneIndices = new Int32Array(clip.tracks.length);
  for (var i = 0; i < clip.tracks.length; i++) {
    boneIndices[i] = this.skeleton.getBoneIndex(clip.tracks[i].boneName);
  }
  this._actions[clip.name] = {
    clip: clip,
    boneIndices: boneIndices,
    time: 0,
    weight: 0,
    fadeSpeed: 0,
    targetWeight: 0,
    timeScale: 1.0,
    loop: true,
    playing: false
  };
  return this;
};

/**
 * Starts playing a registered 4D animation clip immediately.
 * @param {string} clipName
 * @param {Object} [options]
 * @returns {Object|null}
 */
FW.AnimationMixer4D.prototype.play = function (clipName, options) {
  var act = this._actions[clipName];
  if (!act) return null;
  var opts = options || {};
  act.time = opts.startTime !== undefined ? opts.startTime : 0;
  act.weight = opts.weight !== undefined ? opts.weight : 1.0;
  act.targetWeight = act.weight;
  act.fadeSpeed = 0;
  act.timeScale = opts.timeScale !== undefined ? opts.timeScale : 1.0;
  act.loop = opts.loop !== undefined ? !!opts.loop : true;
  act.playing = true;
  if (this._activeList.indexOf(act) === -1) {
    this._activeList.push(act);
  }
  return act;
};

/**
 * Smoothly cross-fades from currently playing 4D animation(s) into `clipName` over `duration` seconds.
 * @param {string} clipName
 * @param {number} [duration=0.35]
 * @param {Object} [options]
 * @returns {Object|null}
 */
FW.AnimationMixer4D.prototype.crossFadeTo = function (clipName, duration, options) {
  var targetAct = this._actions[clipName];
  if (!targetAct) return null;
  var dur = Math.max(0.001, duration !== undefined ? duration : 0.35);
  var opts = options || {};

  for (var i = 0; i < this._activeList.length; i++) {
    var other = this._activeList[i];
    if (other !== targetAct && other.playing) {
      other.targetWeight = 0;
      other.fadeSpeed = -Math.max(0.001, other.weight) / dur;
    }
  }

  targetAct.playing = true;
  if (opts.resetTime !== false) targetAct.time = 0;
  targetAct.loop = opts.loop !== undefined ? !!opts.loop : true;
  targetAct.timeScale = opts.timeScale !== undefined ? opts.timeScale : 1.0;
  targetAct.targetWeight = 1.0;
  targetAct.fadeSpeed = (1.0 - targetAct.weight) / dur;

  if (this._activeList.indexOf(targetAct) === -1) {
    this._activeList.push(targetAct);
  }
  return targetAct;
};

/**
 * Stops a specific clip or all playing clips.
 * @param {string} [clipName]
 */
FW.AnimationMixer4D.prototype.stop = function (clipName) {
  if (clipName) {
    var act = this._actions[clipName];
    if (act) {
      act.playing = false;
      act.weight = 0;
      var idx = this._activeList.indexOf(act);
      if (idx !== -1) this._activeList.splice(idx, 1);
    }
    return;
  }
  for (var i = 0; i < this._activeList.length; i++) {
    this._activeList[i].playing = false;
    this._activeList[i].weight = 0;
  }
  this._activeList.length = 0;
};

FW.AnimationMixer4D.prototype._sampleTrack = function (track, time, bone) {
  var kfs = track.keyframes;
  var len = kfs.length;
  if (len === 0) {
    this._scratchPos.copy(bone.bindPosition);
    this._scratchRot.copy(bone.bindRotor);
    this._scratchScale.copy(bone.bindScale);
    return;
  }

  if (len === 1 || time <= kfs[0].time) {
    var k0 = kfs[0];
    this._scratchPos.copy(k0.position || bone.bindPosition);
    this._scratchRot.copy(k0.rotor || bone.bindRotor);
    this._scratchScale.copy(k0.scale || bone.bindScale);
    return;
  }

  if (time >= kfs[len - 1].time) {
    var kLast = kfs[len - 1];
    this._scratchPos.copy(kLast.position || bone.bindPosition);
    this._scratchRot.copy(kLast.rotor || bone.bindRotor);
    this._scratchScale.copy(kLast.scale || bone.bindScale);
    return;
  }

  var idx = 0;
  for (var i = 0; i < len - 1; i++) {
    if (time >= kfs[i].time && time <= kfs[i + 1].time) {
      idx = i;
      break;
    }
  }

  var a = kfs[idx];
  var b = kfs[idx + 1];
  var span = b.time - a.time;
  var alpha = span > 1e-6 ? (time - a.time) / span : 0;

  var posA = a.position || bone.bindPosition;
  var posB = b.position || bone.bindPosition;
  this._scratchPos.copy(posA).lerp(posB, alpha);

  var rotA = a.rotor || bone.bindRotor;
  var rotB = b.rotor || bone.bindRotor;
  this._scratchRot.copy(rotA).slerp(rotB, alpha);

  var sclA = a.scale || bone.bindScale;
  var sclB = b.scale || bone.bindScale;
  this._scratchScale.copy(sclA).lerp(sclB, alpha);
};

/**
 * Advances all active 4D animation clips, blends SO(4) poses via SLERP, and updates the Skeleton4D (Zero-GC).
 * @param {number} dt
 */
FW.AnimationMixer4D.prototype.update = function (dt) {
  if (!this.skeleton) return;
  this._ensureBlendBuffers();

  var bones = this.skeleton.bones;
  var bCount = bones.length;
  var wSums = this._blendWeightSum;

  for (var bi = 0; bi < bCount; bi++) {
    wSums[bi] = 0;
    this._blendPos[bi].copy(bones[bi].bindPosition);
    this._blendRot[bi].copy(bones[bi].bindRotor);
    this._blendScale[bi].copy(bones[bi].bindScale);
  }

  for (var ai = this._activeList.length - 1; ai >= 0; ai--) {
    var act = this._activeList[ai];
    if (!act.playing) {
      this._activeList.splice(ai, 1);
      continue;
    }

    if (act.fadeSpeed !== 0) {
      act.weight += act.fadeSpeed * dt;
      if ((act.fadeSpeed > 0 && act.weight >= act.targetWeight) ||
          (act.fadeSpeed < 0 && act.weight <= act.targetWeight)) {
        act.weight = act.targetWeight;
        act.fadeSpeed = 0;
      }
    }

    if (act.weight <= 0.0001 && act.targetWeight === 0) {
      act.playing = false;
      act.weight = 0;
      this._activeList.splice(ai, 1);
      continue;
    }

    act.time += dt * act.timeScale;
    var dur = act.clip.duration;
    if (act.loop) {
      act.time = act.time % dur;
      if (act.time < 0) act.time += dur;
    } else if (act.time >= dur) {
      act.time = dur;
    }

    var tracks = act.clip.tracks;
    var indices = act.boneIndices;
    var w = act.weight;

    for (var ti = 0; ti < tracks.length; ti++) {
      var boneIdx = indices[ti];
      if (boneIdx < 0 || boneIdx >= bCount) continue;

      this._sampleTrack(tracks[ti], act.time, bones[boneIdx]);
      var prevW = wSums[boneIdx];
      var newW = prevW + w;
      if (newW <= 1e-6) continue;

      if (prevW <= 1e-6) {
        this._blendPos[boneIdx].copy(this._scratchPos);
        this._blendRot[boneIdx].copy(this._scratchRot);
        this._blendScale[boneIdx].copy(this._scratchScale);
      } else {
        var blendT = w / newW;
        this._blendPos[boneIdx].lerp(this._scratchPos, blendT);
        this._blendRot[boneIdx].slerp(this._scratchRot, blendT);
        this._blendScale[boneIdx].lerp(this._scratchScale, blendT);
      }
      wSums[boneIdx] = newW;
    }
  }

  for (var k = 0; k < bCount; k++) {
    if (wSums[k] > 0) {
      bones[k].position.copy(this._blendPos[k]);
      bones[k].rotor.copy(this._blendRot[k]);
      bones[k].scale.copy(this._blendScale[k]);
    }
  }

  this.skeleton.update();
};

/**
 * 4D Skinned Polytope that deforms a base Polytope's 4D vertices on the CPU using up to 4 bone
 * influences per vertex in a Zero-GC pre-allocated buffer before hyperplane slicing.
 * @class
 * @param {FW.Polytope} basePolytope Rest-pose 4D polytope
 * @param {FW.Skeleton4D} skeleton Driving 4D skeleton
 * @param {Uint8Array|Uint16Array|Int32Array} skinIndices 4 bone indices per vertex (length = vertexCount * 4)
 * @param {Float32Array} skinWeights 4 bone weights per vertex (length = vertexCount * 4)
 */
FW.SkinnedPolytope4D = function SkinnedPolytope4D(basePolytope, skeleton, skinIndices, skinWeights) {
  this.basePolytope = basePolytope;
  this.skeleton = skeleton;
  var vCount = basePolytope.vertexCount;

  this.skinIndices = skinIndices || new Uint16Array(vCount * 4);
  this.skinWeights = skinWeights || new Float32Array(vCount * 4);
  if (!skinWeights) {
    for (var i = 0; i < vCount; i++) {
      this.skinWeights[i * 4] = 1.0;
    }
  }

  // Clone rest-pose buffers into deformed Polytope instance (Zero-GC during runtime updates)
  this._restVertices = new Float32Array(basePolytope.vertices);
  var deformedVerts = new Float32Array(basePolytope.vertices);
  var deformedNormals = new Float32Array(basePolytope.normals4D);
  this.polytope = new FW.Polytope(deformedVerts, basePolytope.tetrahedra, deformedNormals);
  this.recomputeNormals = true;
};

/**
 * Automatically computes smooth 4D bone skin weights along a chosen 4D coordinate axis ('x'|'y'|'z'|'w')
 * based on each bone's bind-pose joint position (Zero-GC helper).
 * @param {'x'|'y'|'z'|'w'} [axis='y']
 * @param {number} [falloff=1.5]
 */
FW.SkinnedPolytope4D.prototype.autoWeightByAxis = function (axis, falloff) {
  var ax = axis || 'y';
  var comp = ax === 'x' ? 0 : (ax === 'z' ? 2 : (ax === 'w' ? 3 : 1));
  var p = falloff !== undefined ? falloff : 1.5;
  var bones = this.skeleton.bones;
  var bCount = bones.length;
  if (bCount === 0) return;

  var vCount = this.basePolytope.vertexCount;
  var verts = this._restVertices;

  for (var v = 0; v < vCount; v++) {
    var vCoord = verts[v * 4 + comp];
    var bestIdx = [0, 0, 0, 0];
    var bestW = [0, 0, 0, 0];

    for (var b = 0; b < bCount; b++) {
      var bp = bones[b].bindPosition;
      var bCoord = comp === 0 ? bp.x : (comp === 1 ? bp.y : (comp === 2 ? bp.z : bp.w));
      var d = Math.abs(vCoord - bCoord) + 0.05;
      var w = 1.0 / Math.pow(d, p);

      for (var slot = 0; slot < 4; slot++) {
        if (w > bestW[slot]) {
          for (var shift = 3; shift > slot; shift--) {
            bestW[shift] = bestW[shift - 1];
            bestIdx[shift] = bestIdx[shift - 1];
          }
          bestW[slot] = w;
          bestIdx[slot] = b;
          break;
        }
      }
    }

    var sum = bestW[0] + bestW[1] + bestW[2] + bestW[3];
    var invSum = sum > 1e-6 ? 1.0 / sum : 1.0;
    var o = v * 4;
    for (var k = 0; k < 4; k++) {
      this.skinIndices[o + k] = bestIdx[k];
      this.skinWeights[o + k] = bestW[k] * invSum;
    }
  }
};

/**
 * Applies Linear Blend Skinning (LBS) in 4D Euclidean space across all vertices in place (Zero-GC).
 * @returns {FW.Polytope}
 */
FW.SkinnedPolytope4D.prototype.update = function () {
  var bones = this.skeleton.bones;
  var bLen = bones.length;
  var src = this._restVertices;
  var dst = this.polytope.vertices;
  var sIdx = this.skinIndices;
  var sWgt = this.skinWeights;
  var vCount = this.polytope.vertexCount;

  for (var v = 0; v < vCount; v++) {
    var o = v * 4;
    var vx = src[o], vy = src[o + 1], vz = src[o + 2], vw = src[o + 3];
    var ox = 0, oy = 0, oz = 0, ow = 0;
    var totalW = 0;

    for (var k = 0; k < 4; k++) {
      var w = sWgt[o + k];
      if (w <= 0) continue;
      var bi = sIdx[o + k];
      if (bi >= bLen) continue;
      var st = bones[bi].skinTransform4D;
      var m = st.linear.elements;
      var t = st.translation;

      ox += w * (m[0] * vx + m[4] * vy + m[8] * vz  + m[12] * vw + t.x);
      oy += w * (m[1] * vx + m[5] * vy + m[9] * vz  + m[13] * vw + t.y);
      oz += w * (m[2] * vx + m[6] * vy + m[10] * vz + m[14] * vw + t.z);
      ow += w * (m[3] * vx + m[7] * vy + m[11] * vz + m[15] * vw + t.w);
      totalW += w;
    }

    if (totalW > 1e-6) {
      dst[o] = ox;
      dst[o + 1] = oy;
      dst[o + 2] = oz;
      dst[o + 3] = ow;
    } else {
      dst[o] = vx;
      dst[o + 1] = vy;
      dst[o + 2] = vz;
      dst[o + 3] = vw;
    }
  }

  if (this.recomputeNormals) {
    FW.Polytope.computeTetraNormalsInto(dst, this.polytope.tetrahedra, this.polytope.normals4D);
  }
  this.polytope.recomputeBoundingRadius();
  return this.polytope;
};

/**
 * Releases references held by SkinnedPolytope4D.
 */
FW.SkinnedPolytope4D.prototype.dispose = function () {
  this._restVertices = null;
  this.skinIndices = null;
  this.skinWeights = null;
  this.polytope = null;
};

// ============================================================================
// 11. 4D HEXADECATREE, 4D CHARACTER CONTROLLER, 4D A* NAVMESH & POST-PROCESS
// ============================================================================

/**
 * 4D Hexadecatree Spatial Partitioning (4-dimensional generalization of Octree: 2^4 = 16 hyper-octants).
 * Uses a pre-allocated node and entry pool for Zero-GC dynamic spatial indexing, hyperbox queries,
 * hypersphere queries, and 4D slab raycasting.
 * @class
 * @param {Object} [options]
 */
FW.Hexadecatree4D = function Hexadecatree4D(options) {
  var opts = options || {};
  this.center = opts.center ? opts.center.clone() : new FW.Vector4(0, 0, 0, 0);
  this.halfSize = opts.halfSize !== undefined ? opts.halfSize : 64.0;
  this.maxDepth = opts.maxDepth !== undefined ? Math.max(1, Math.min(8, opts.maxDepth | 0)) : 5;
  this.maxItemsPerNode = opts.maxItemsPerNode !== undefined ? Math.max(2, opts.maxItemsPerNode | 0) : 8;
  this._maxNodes = opts.maxNodes || 2048;
  this._maxEntries = opts.maxEntries || 8192;

  // Pre-allocated Structure-of-Arrays Node Pool (Zero-GC)
  this._nodeCx = new Float32Array(this._maxNodes);
  this._nodeCy = new Float32Array(this._maxNodes);
  this._nodeCz = new Float32Array(this._maxNodes);
  this._nodeCw = new Float32Array(this._maxNodes);
  this._nodeHalf = new Float32Array(this._maxNodes);
  this._nodeDepth = new Uint8Array(this._maxNodes);
  this._nodeIsLeaf = new Uint8Array(this._maxNodes);
  this._nodeFirstEntry = new Int32Array(this._maxNodes);
  this._nodeEntryCount = new Uint16Array(this._maxNodes);
  this._nodeChildren = new Int32Array(this._maxNodes * 16);
  this._nodeCount = 0;

  // Pre-allocated Entry Linked-List Pool (Zero-GC)
  this._entryEntities = new Array(this._maxEntries);
  this._entryMinX = new Float32Array(this._maxEntries);
  this._entryMinY = new Float32Array(this._maxEntries);
  this._entryMinZ = new Float32Array(this._maxEntries);
  this._entryMinW = new Float32Array(this._maxEntries);
  this._entryMaxX = new Float32Array(this._maxEntries);
  this._entryMaxY = new Float32Array(this._maxEntries);
  this._entryMaxZ = new Float32Array(this._maxEntries);
  this._entryMaxW = new Float32Array(this._maxEntries);
  this._entryNext = new Int32Array(this._maxEntries);
  this._entryCount = 0;

  this._queryStamp = 0;
  this._stack = new Int32Array(this._maxNodes);
  this._entityScratchMat = new FW.Matrix4D();
  this.clear();
};

FW.Hexadecatree4D.prototype._allocNode = function (cx, cy, cz, cw, half, depth) {
  if (this._nodeCount >= this._maxNodes) return -1;
  var idx = this._nodeCount++;
  this._nodeCx[idx] = cx;
  this._nodeCy[idx] = cy;
  this._nodeCz[idx] = cz;
  this._nodeCw[idx] = cw;
  this._nodeHalf[idx] = half;
  this._nodeDepth[idx] = depth;
  this._nodeIsLeaf[idx] = 1;
  this._nodeFirstEntry[idx] = -1;
  this._nodeEntryCount[idx] = 0;
  var cBase = idx * 16;
  for (var i = 0; i < 16; i++) {
    this._nodeChildren[cBase + i] = -1;
  }
  return idx;
};

FW.Hexadecatree4D.prototype._allocEntry = function (entity, minX, minY, minZ, minW, maxX, maxY, maxZ, maxW) {
  if (this._entryCount >= this._maxEntries) return -1;
  var idx = this._entryCount++;
  this._entryEntities[idx] = entity;
  this._entryMinX[idx] = minX;
  this._entryMinY[idx] = minY;
  this._entryMinZ[idx] = minZ;
  this._entryMinW[idx] = minW;
  this._entryMaxX[idx] = maxX;
  this._entryMaxY[idx] = maxY;
  this._entryMaxZ[idx] = maxZ;
  this._entryMaxW[idx] = maxW;
  this._entryNext[idx] = -1;
  return idx;
};

/**
 * Resets the Hexadecatree4D to an empty root hypercube (Zero-GC).
 */
FW.Hexadecatree4D.prototype.clear = function () {
  this._nodeCount = 0;
  this._entryCount = 0;
  this._allocNode(this.center.x, this.center.y, this.center.z, this.center.w, this.halfSize, 0);
};

FW.Hexadecatree4D.prototype._computeEntityBounds4D = function (ent, outBounds) {
  var px = ent.position.x, py = ent.position.y, pz = ent.position.z, pw = ent.position.w;
  var col = ent.collider;
  if (col) {
    if (col.type === 'hypersphere') {
      var r = col.radius;
      outBounds[0] = px - r; outBounds[1] = py - r; outBounds[2] = pz - r; outBounds[3] = pw - r;
      outBounds[4] = px + r; outBounds[5] = py + r; outBounds[6] = pz + r; outBounds[7] = pw + r;
      return;
    }
    if (col.type === 'aabb4d') {
      var he = col.halfExtents;
      outBounds[0] = px - he.x; outBounds[1] = py - he.y; outBounds[2] = pz - he.z; outBounds[3] = pw - he.w;
      outBounds[4] = px + he.x; outBounds[5] = py + he.y; outBounds[6] = pz + he.z; outBounds[7] = pw + he.w;
      return;
    }
    if (col.type === 'obb4d') {
      var ohe = col.halfExtents;
      var m = ent.getRotationMatrix().elements;
      var rx = Math.abs(m[0]) * ohe.x + Math.abs(m[4]) * ohe.y + Math.abs(m[8]) * ohe.z  + Math.abs(m[12]) * ohe.w;
      var ry = Math.abs(m[1]) * ohe.x + Math.abs(m[5]) * ohe.y + Math.abs(m[9]) * ohe.z  + Math.abs(m[13]) * ohe.w;
      var rz = Math.abs(m[2]) * ohe.x + Math.abs(m[6]) * ohe.y + Math.abs(m[10]) * ohe.z + Math.abs(m[14]) * ohe.w;
      var rw = Math.abs(m[3]) * ohe.x + Math.abs(m[7]) * ohe.y + Math.abs(m[11]) * ohe.z + Math.abs(m[15]) * ohe.w;
      outBounds[0] = px - rx; outBounds[1] = py - ry; outBounds[2] = pz - rz; outBounds[3] = pw - rw;
      outBounds[4] = px + rx; outBounds[5] = py + ry; outBounds[6] = pz + rz; outBounds[7] = pw + rw;
      return;
    }
  }
  var rPoly = ent.polytope
    ? ent.polytope.boundingRadius4D * Math.max(Math.abs(ent.scale.x), Math.abs(ent.scale.y), Math.abs(ent.scale.z), Math.abs(ent.scale.w))
    : 0.5;
  outBounds[0] = px - rPoly; outBounds[1] = py - rPoly; outBounds[2] = pz - rPoly; outBounds[3] = pw - rPoly;
  outBounds[4] = px + rPoly; outBounds[5] = py + rPoly; outBounds[6] = pz + rPoly; outBounds[7] = pw + rPoly;
};

FW.Hexadecatree4D.prototype._subdivideNode = function (nodeIdx) {
  var cx = this._nodeCx[nodeIdx], cy = this._nodeCy[nodeIdx], cz = this._nodeCz[nodeIdx], cw = this._nodeCw[nodeIdx];
  var childHalf = this._nodeHalf[nodeIdx] * 0.5;
  var childDepth = this._nodeDepth[nodeIdx] + 1;
  var cBase = nodeIdx * 16;

  for (var oct = 0; oct < 16; oct++) {
    var ox = (oct & 1) ? childHalf : -childHalf;
    var oy = (oct & 2) ? childHalf : -childHalf;
    var oz = (oct & 4) ? childHalf : -childHalf;
    var ow = (oct & 8) ? childHalf : -childHalf;
    var childIdx = this._allocNode(cx + ox, cy + oy, cz + oz, cw + ow, childHalf, childDepth);
    if (childIdx === -1) return false;
    this._nodeChildren[cBase + oct] = childIdx;
  }

  this._nodeIsLeaf[nodeIdx] = 0;
  var curEntry = this._nodeFirstEntry[nodeIdx];
  this._nodeFirstEntry[nodeIdx] = -1;
  this._nodeEntryCount[nodeIdx] = 0;

  while (curEntry !== -1) {
    var nextEntry = this._entryNext[curEntry];
    this._insertEntryIntoChildren(nodeIdx, curEntry);
    curEntry = nextEntry;
  }
  return true;
};

FW.Hexadecatree4D.prototype._insertEntryIntoChildren = function (nodeIdx, entryIdx) {
  var minX = this._entryMinX[entryIdx], minY = this._entryMinY[entryIdx], minZ = this._entryMinZ[entryIdx], minW = this._entryMinW[entryIdx];
  var maxX = this._entryMaxX[entryIdx], maxY = this._entryMaxY[entryIdx], maxZ = this._entryMaxZ[entryIdx], maxW = this._entryMaxW[entryIdx];
  var cBase = nodeIdx * 16;
  var placed = false;

  for (var oct = 0; oct < 16; oct++) {
    var cIdx = this._nodeChildren[cBase + oct];
    if (cIdx === -1) continue;
    var h = this._nodeHalf[cIdx];
    var ccx = this._nodeCx[cIdx], ccy = this._nodeCy[cIdx], ccz = this._nodeCz[cIdx], ccw = this._nodeCw[cIdx];

    if (maxX < ccx - h || minX > ccx + h ||
        maxY < ccy - h || minY > ccy + h ||
        maxZ < ccz - h || minZ > ccz + h ||
        maxW < ccw - h || minW > ccw + h) {
      continue;
    }

    if (!placed) {
      this._insertEntryAtNode(cIdx, entryIdx);
      placed = true;
    } else {
      var dup = this._allocEntry(
        this._entryEntities[entryIdx], minX, minY, minZ, minW, maxX, maxY, maxZ, maxW
      );
      if (dup !== -1) {
        this._insertEntryAtNode(cIdx, dup);
      }
    }
  }

  if (!placed) {
    this._entryNext[entryIdx] = this._nodeFirstEntry[nodeIdx];
    this._nodeFirstEntry[nodeIdx] = entryIdx;
    this._nodeEntryCount[nodeIdx]++;
  }
};

FW.Hexadecatree4D.prototype._insertEntryAtNode = function (nodeIdx, entryIdx) {
  if (this._nodeIsLeaf[nodeIdx]) {
    this._entryNext[entryIdx] = this._nodeFirstEntry[nodeIdx];
    this._nodeFirstEntry[nodeIdx] = entryIdx;
    this._nodeEntryCount[nodeIdx]++;

    if (this._nodeEntryCount[nodeIdx] > this.maxItemsPerNode &&
        this._nodeDepth[nodeIdx] < this.maxDepth) {
      this._subdivideNode(nodeIdx);
    }
  } else {
    this._insertEntryIntoChildren(nodeIdx, entryIdx);
  }
};

var _boundsScratch = new Float32Array(8);

/**
 * Inserts a single Entity4D into the Hexadecatree4D (Zero-GC).
 * @param {FW.Entity4D} entity
 */
FW.Hexadecatree4D.prototype.insert = function (entity) {
  if (!entity) return;
  this._computeEntityBounds4D(entity, _boundsScratch);
  var entryIdx = this._allocEntry(
    entity,
    _boundsScratch[0], _boundsScratch[1], _boundsScratch[2], _boundsScratch[3],
    _boundsScratch[4], _boundsScratch[5], _boundsScratch[6], _boundsScratch[7]
  );
  if (entryIdx !== -1) {
    this._insertEntryAtNode(0, entryIdx);
  }
};

/**
 * Rebuilds the entire Hexadecatree4D from an array of Entity4D objects (Zero-GC).
 * @param {FW.Entity4D[]} entities
 */
FW.Hexadecatree4D.prototype.rebuild = function (entities) {
  this.clear();
  for (var i = 0; i < entities.length; i++) {
    var ent = entities[i];
    if (ent && (ent.collider || ent.visible)) {
      this.insert(ent);
    }
  }
};

/**
 * Queries all unique Entity4D objects intersecting a 4D axis-aligned hyperbox (Zero-GC).
 * @param {FW.Vector4} center4
 * @param {FW.Vector4} halfExtents4
 * @param {Array} outArray
 * @returns {Array}
 */
FW.Hexadecatree4D.prototype.queryHyperBox = function (center4, halfExtents4, outArray) {
  outArray.length = 0;
  if (this._nodeCount === 0) return outArray;

  var qMinX = center4.x - halfExtents4.x, qMaxX = center4.x + halfExtents4.x;
  var qMinY = center4.y - halfExtents4.y, qMaxY = center4.y + halfExtents4.y;
  var qMinZ = center4.z - halfExtents4.z, qMaxZ = center4.z + halfExtents4.z;
  var qMinW = center4.w - halfExtents4.w, qMaxW = center4.w + halfExtents4.w;

  var stamp = ++this._queryStamp;
  var stack = this._stack;
  var sp = 0;
  stack[sp++] = 0;

  while (sp > 0) {
    var nIdx = stack[--sp];
    var h = this._nodeHalf[nIdx];
    var cx = this._nodeCx[nIdx], cy = this._nodeCy[nIdx], cz = this._nodeCz[nIdx], cw = this._nodeCw[nIdx];

    if (qMaxX < cx - h || qMinX > cx + h ||
        qMaxY < cy - h || qMinY > cy + h ||
        qMaxZ < cz - h || qMinZ > cz + h ||
        qMaxW < cw - h || qMinW > cw + h) {
      continue;
    }

    var eIdx = this._nodeFirstEntry[nIdx];
    while (eIdx !== -1) {
      var ent = this._entryEntities[eIdx];
      if (ent && ent._hexQueryStamp !== stamp) {
        if (!(qMaxX < this._entryMinX[eIdx] || qMinX > this._entryMaxX[eIdx] ||
              qMaxY < this._entryMinY[eIdx] || qMinY > this._entryMaxY[eIdx] ||
              qMaxZ < this._entryMinZ[eIdx] || qMinZ > this._entryMaxZ[eIdx] ||
              qMaxW < this._entryMinW[eIdx] || qMinW > this._entryMaxW[eIdx])) {
          ent._hexQueryStamp = stamp;
          outArray.push(ent);
        }
      }
      eIdx = this._entryNext[eIdx];
    }

    if (!this._nodeIsLeaf[nIdx]) {
      var cBase = nIdx * 16;
      for (var oct = 0; oct < 16; oct++) {
        var child = this._nodeChildren[cBase + oct];
        if (child !== -1) stack[sp++] = child;
      }
    }
  }
  return outArray;
};

/**
 * Queries all unique Entity4D objects intersecting a 4D hypersphere (Zero-GC).
 * @param {FW.Vector4} center4
 * @param {number} radius
 * @param {Array} outArray
 * @returns {Array}
 */
FW.Hexadecatree4D.prototype.queryHypersphere = function (center4, radius, outArray) {
  outArray.length = 0;
  if (this._nodeCount === 0) return outArray;

  var qx = center4.x, qy = center4.y, qz = center4.z, qw = center4.w;
  var rSq = radius * radius;
  var stamp = ++this._queryStamp;
  var stack = this._stack;
  var sp = 0;
  stack[sp++] = 0;

  while (sp > 0) {
    var nIdx = stack[--sp];
    var h = this._nodeHalf[nIdx];
    var cx = this._nodeCx[nIdx], cy = this._nodeCy[nIdx], cz = this._nodeCz[nIdx], cw = this._nodeCw[nIdx];

    var dx = Math.max(0, Math.abs(qx - cx) - h);
    var dy = Math.max(0, Math.abs(qy - cy) - h);
    var dz = Math.max(0, Math.abs(qz - cz) - h);
    var dw = Math.max(0, Math.abs(qw - cw) - h);
    if (dx * dx + dy * dy + dz * dz + dw * dw > rSq) continue;

    var eIdx = this._nodeFirstEntry[nIdx];
    while (eIdx !== -1) {
      var ent = this._entryEntities[eIdx];
      if (ent && ent._hexQueryStamp !== stamp) {
        var clX = Math.max(this._entryMinX[eIdx], Math.min(qx, this._entryMaxX[eIdx]));
        var clY = Math.max(this._entryMinY[eIdx], Math.min(qy, this._entryMaxY[eIdx]));
        var clZ = Math.max(this._entryMinZ[eIdx], Math.min(qz, this._entryMaxZ[eIdx]));
        var clW = Math.max(this._entryMinW[eIdx], Math.min(qw, this._entryMaxW[eIdx]));
        var ddx = qx - clX, ddy = qy - clY, ddz = qz - clZ, ddw = qw - clW;
        if (ddx * ddx + ddy * ddy + ddz * ddz + ddw * ddw <= rSq) {
          ent._hexQueryStamp = stamp;
          outArray.push(ent);
        }
      }
      eIdx = this._entryNext[eIdx];
    }

    if (!this._nodeIsLeaf[nIdx]) {
      var cBase = nIdx * 16;
      for (var oct = 0; oct < 16; oct++) {
        var child = this._nodeChildren[cBase + oct];
        if (child !== -1) stack[sp++] = child;
      }
    }
  }
  return outArray;
};

/**
 * Queries candidate Entity4D objects along a 4D ray segment using 4D slab intersection (Zero-GC).
 * @param {FW.Vector4} origin4
 * @param {FW.Vector4} dir4
 * @param {number} maxDistance
 * @param {Array} outArray
 * @returns {Array}
 */
FW.Hexadecatree4D.prototype.queryRay4D = function (origin4, dir4, maxDistance, outArray) {
  outArray.length = 0;
  if (this._nodeCount === 0) return outArray;

  var ox = origin4.x, oy = origin4.y, oz = origin4.z, ow = origin4.w;
  var dx = dir4.x, dy = dir4.y, dz = dir4.z, dw = dir4.w;
  var len = Math.sqrt(dx * dx + dy * dy + dz * dz + dw * dw);
  if (len < FW.EPSILON) return outArray;
  dx /= len; dy /= len; dz /= len; dw /= len;

  var maxDist = maxDistance !== undefined ? maxDistance : 1000;
  var stamp = ++this._queryStamp;
  var stack = this._stack;
  var sp = 0;
  stack[sp++] = 0;

  while (sp > 0) {
    var nIdx = stack[--sp];
    var h = this._nodeHalf[nIdx];
    var cx = this._nodeCx[nIdx], cy = this._nodeCy[nIdx], cz = this._nodeCz[nIdx], cw = this._nodeCw[nIdx];
    if (!this._rayIntersectsBox4D(ox, oy, oz, ow, dx, dy, dz, dw, cx - h, cy - h, cz - h, cw - h, cx + h, cy + h, cz + h, cw + h, maxDist)) {
      continue;
    }

    var eIdx = this._nodeFirstEntry[nIdx];
    while (eIdx !== -1) {
      var ent = this._entryEntities[eIdx];
      if (ent && ent._hexQueryStamp !== stamp) {
        if (this._rayIntersectsBox4D(
          ox, oy, oz, ow, dx, dy, dz, dw,
          this._entryMinX[eIdx], this._entryMinY[eIdx], this._entryMinZ[eIdx], this._entryMinW[eIdx],
          this._entryMaxX[eIdx], this._entryMaxY[eIdx], this._entryMaxZ[eIdx], this._entryMaxW[eIdx],
          maxDist
        )) {
          ent._hexQueryStamp = stamp;
          outArray.push(ent);
        }
      }
      eIdx = this._entryNext[eIdx];
    }

    if (!this._nodeIsLeaf[nIdx]) {
      var cBase = nIdx * 16;
      for (var oct = 0; oct < 16; oct++) {
        var child = this._nodeChildren[cBase + oct];
        if (child !== -1) stack[sp++] = child;
      }
    }
  }
  return outArray;
};

FW.Hexadecatree4D.prototype._rayIntersectsBox4D = function (
  ox, oy, oz, ow, dx, dy, dz, dw,
  minX, minY, minZ, minW, maxX, maxY, maxZ, maxW, maxDist
) {
  var tMin = 0.0;
  var tMax = maxDist;

  if (Math.abs(dx) < FW.EPSILON) {
    if (ox < minX || ox > maxX) return false;
  } else {
    var invX = 1.0 / dx;
    var tx1 = (minX - ox) * invX, tx2 = (maxX - ox) * invX;
    if (tx1 > tx2) { var tmpX = tx1; tx1 = tx2; tx2 = tmpX; }
    if (tx1 > tMin) tMin = tx1;
    if (tx2 < tMax) tMax = tx2;
    if (tMin > tMax) return false;
  }

  if (Math.abs(dy) < FW.EPSILON) {
    if (oy < minY || oy > maxY) return false;
  } else {
    var invY = 1.0 / dy;
    var ty1 = (minY - oy) * invY, ty2 = (maxY - oy) * invY;
    if (ty1 > ty2) { var tmpY = ty1; ty1 = ty2; ty2 = tmpY; }
    if (ty1 > tMin) tMin = ty1;
    if (ty2 < tMax) tMax = ty2;
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < FW.EPSILON) {
    if (oz < minZ || oz > maxZ) return false;
  } else {
    var invZ = 1.0 / dz;
    var tz1 = (minZ - oz) * invZ, tz2 = (maxZ - oz) * invZ;
    if (tz1 > tz2) { var tmpZ = tz1; tz1 = tz2; tz2 = tmpZ; }
    if (tz1 > tMin) tMin = tz1;
    if (tz2 < tMax) tMax = tz2;
    if (tMin > tMax) return false;
  }

  if (Math.abs(dw) < FW.EPSILON) {
    if (ow < minW || ow > maxW) return false;
  } else {
    var invW = 1.0 / dw;
    var tw1 = (minW - ow) * invW, tw2 = (maxW - ow) * invW;
    if (tw1 > tw2) { var tmpW = tw1; tw1 = tw2; tw2 = tmpW; }
    if (tw1 > tMin) tMin = tw1;
    if (tw2 < tMax) tMax = tw2;
    if (tMin > tMax) return false;
  }

  return tMax >= 0.0 && tMin <= maxDist;
};

// Integrate Hexadecatree4D broadphase into Physics4D while preserving v4.0.0 compatibility
FW.Physics4D.prototype.enableHexadecatree = function (options) {
  this.broadphase = new FW.Hexadecatree4D(options);
  this._broadphaseCandidates = [];
  this._queryCenter = new FW.Vector4();
  this._queryExtents = new FW.Vector4();
  return this.broadphase;
};

var _BasePhysicsStep = FW.Physics4D.prototype.step;
FW.Physics4D.prototype.step = function (entities, dt, substeps) {
  if (!this.broadphase) {
    return _BasePhysicsStep.call(this, entities, dt, substeps);
  }

  var steps = (substeps !== undefined && substeps >= 1) ? (substeps | 0) : 2;
  var subDt = dt / steps;
  var gx = this.gravity.x, gy = this.gravity.y, gz = this.gravity.z, gw = this.gravity.w;
  var candidates = this._broadphaseCandidates;
  var qExt = this._queryExtents;

  for (var s = 0; s < steps; s++) {
    for (var w = 0; w < this.gravityWells.length; w++) {
      this.gravityWells[w].apply(entities, subDt);
    }

    for (var i = 0; i < entities.length; i++) {
      var e = entities[i];
      if (!e.collider || e.collider.isStatic) continue;
      e.velocity.x += gx * subDt;
      e.velocity.y += gy * subDt;
      e.velocity.z += gz * subDt;
      e.velocity.w += gw * subDt;

      e.position.x += e.velocity.x * subDt;
      e.position.y += e.velocity.y * subDt;
      e.position.z += e.velocity.z * subDt;
      e.position.w += e.velocity.w * subDt;
    }

    this.broadphase.rebuild(entities);
    for (var a = 0; a < entities.length; a++) {
      var entA = entities[a];
      if (!entA.collider || entA.collider.isStatic) continue;
      var colA = entA.collider;
      if (colA.type === 'hypersphere') {
        var r = colA.radius + 0.1;
        qExt.set(r, r, r, r);
      } else {
        var he = colA.halfExtents;
        var maxH = Math.max(he.x, he.y, he.z, he.w) + 0.25;
        qExt.set(maxH, maxH, maxH, maxH);
      }
      this.broadphase.queryHyperBox(entA.position, qExt, candidates);
      for (var c = 0; c < candidates.length; c++) {
        var entB = candidates[c];
        if (entB === entA || !entB.collider) continue;
        if (!entB.collider.isStatic && entB._hexOrderIdx < a) continue;
        this.resolvePair(entA, entB);
      }
      entA._hexOrderIdx = a;
    }
  }
};

/**
 * 4D Hypercapsule Character Controller.
 * Implements 3-spatial-axis horizontal movement (X, Z, W) + Y-axis gravity & jump,
 * 4D Collide & Slide along arbitrary 4D hyperplanes, automatic Step Offset climbing,
 * and walkable slope angle enforcement (Zero-GC).
 * @class
 * @param {FW.Entity4D} entity
 * @param {Object} [options]
 */
FW.CharacterController4D = function CharacterController4D(entity, options) {
  var opts = options || {};
  this.entity = entity;
  this.radius = opts.radius !== undefined ? opts.radius : 0.4;
  this.height = opts.height !== undefined ? opts.height : 1.8;
  this.stepOffset = opts.stepOffset !== undefined ? opts.stepOffset : 0.42;
  this.slopeLimit = opts.slopeLimit !== undefined ? opts.slopeLimit : (45 * Math.PI / 180);
  this.minSlopeY = Math.cos(this.slopeLimit);
  this.gravity = opts.gravity !== undefined ? opts.gravity : -20.0;
  this.jumpSpeed = opts.jumpSpeed !== undefined ? opts.jumpSpeed : 8.2;
  this.skinWidth = opts.skinWidth !== undefined ? opts.skinWidth : 0.02;
  this.maxSlideIterations = opts.maxSlideIterations || 4;

  this.isGrounded = false;
  this.velocity = new FW.Vector4(0, 0, 0, 0);
  this.groundNormal = new FW.Vector4(0, 1, 0, 0);

  // Zero-GC scratch state
  this._contactNormal = new FW.Vector4();
  this._localP = new FW.Vector4();
  this._localN = new FW.Vector4();
  this._diff = new FW.Vector4();
  this._savedPos = new FW.Vector4();
  this._stepPos = new FW.Vector4();
  this._candidates = [];
  this._queryExtents = new FW.Vector4();
};

/**
 * Triggers a vertical Y-axis jump if the character is currently grounded.
 * @param {number} [speed]
 * @returns {boolean}
 */
FW.CharacterController4D.prototype.jump = function (speed) {
  if (!this.isGrounded) return false;
  this.velocity.y = speed !== undefined ? speed : this.jumpSpeed;
  this.isGrounded = false;
  return true;
};

/**
 * Computes deepest 4D hypercapsule penetration against a collider entity (Zero-GC).
 * Returns penetration depth (> 0 if overlapping) and writes unit push-out normal into `outNormal`.
 * @private
 */
FW.CharacterController4D.prototype._testHypercapsuleOverlap = function (pos, other, outNormal) {
  var col = other.collider;
  if (!col || col.isTrigger) return 0;

  var halfSeg = Math.max(0.01, this.height * 0.5 - this.radius);
  var r = this.radius + this.skinWidth;
  var ox = other.position.x, oy = other.position.y, oz = other.position.z, ow = other.position.w;

  if (col.type === 'hypersphere') {
    var clampedY = Math.max(pos.y - halfSeg, Math.min(oy, pos.y + halfSeg));
    var dx = pos.x - ox, dy = clampedY - oy, dz = pos.z - oz, dw = pos.w - ow;
    var dSq = dx * dx + dy * dy + dz * dz + dw * dw;
    var rSum = r + col.radius;
    if (dSq >= rSum * rSum) return 0;
    var d = Math.sqrt(dSq);
    if (d < FW.EPSILON) {
      outNormal.set(0, 1, 0, 0);
      return rSum;
    }
    var invD = 1.0 / d;
    outNormal.set(dx * invD, dy * invD, dz * invD, dw * invD);
    return rSum - d;
  }

  if (col.type === 'aabb4d') {
    var he = col.halfExtents;
    var minY = oy - he.y, maxY = oy + he.y;
    var capMinY = pos.y - halfSeg, capMaxY = pos.y + halfSeg;
    var segY = Math.max(capMinY, Math.min((minY + maxY) * 0.5, capMaxY));
    var boxY = Math.max(minY, Math.min(segY, maxY));

    var boxX = Math.max(ox - he.x, Math.min(pos.x, ox + he.x));
    var boxZ = Math.max(oz - he.z, Math.min(pos.z, oz + he.z));
    var boxW = Math.max(ow - he.w, Math.min(pos.w, ow + he.w));

    var sdx = pos.x - boxX, sdy = segY - boxY, sdz = pos.z - boxZ, sdw = pos.w - boxW;
    var sDistSq = sdx * sdx + sdy * sdy + sdz * sdz + sdw * sdw;
    if (sDistSq >= r * r) return 0;

    var sDist = Math.sqrt(sDistSq);
    if (sDist < FW.EPSILON) {
      // Capsule center axis is inside AABB4D: find minimum exit face
      var penX = (he.x + r) - Math.abs(pos.x - ox);
      var penY = (he.y + halfSeg + r) - Math.abs(pos.y - oy);
      var penZ = (he.z + r) - Math.abs(pos.z - oz);
      var penW = (he.w + r) - Math.abs(pos.w - ow);
      var minPen = penX;
      outNormal.set(pos.x >= ox ? 1 : -1, 0, 0, 0);
      if (penY < minPen) { minPen = penY; outNormal.set(0, pos.y >= oy ? 1 : -1, 0, 0); }
      if (penZ < minPen) { minPen = penZ; outNormal.set(0, 0, pos.z >= oz ? 1 : -1, 0); }
      if (penW < minPen) { minPen = penW; outNormal.set(0, 0, 0, pos.w >= ow ? 1 : -1); }
      return minPen;
    }

    var invSD = 1.0 / sDist;
    outNormal.set(sdx * invSD, sdy * invSD, sdz * invSD, sdw * invSD);
    return r - sDist;
  }

  if (col.type === 'obb4d') {
    var oMat = other.getRotationMatrix();
    var ohe = col.halfExtents;
    // Sample 3 points along the capsule Y-spine (bottom, center, top) in OBB local space
    var maxPenOBB = 0;
    for (var s = -1; s <= 1; s++) {
      var sampleY = pos.y + s * halfSeg;
      this._diff.set(pos.x - ox, sampleY - oy, pos.z - oz, pos.w - ow);
      oMat.transformVector4Transposed(this._diff, this._localP);

      var lx = Math.max(-ohe.x, Math.min(this._localP.x, ohe.x));
      var ly = Math.max(-ohe.y, Math.min(this._localP.y, ohe.y));
      var lz = Math.max(-ohe.z, Math.min(this._localP.z, ohe.z));
      var lw = Math.max(-ohe.w, Math.min(this._localP.w, ohe.w));

      var dlx = this._localP.x - lx, dly = this._localP.y - ly, dlz = this._localP.z - lz, dlw = this._localP.w - lw;
      var dlSq = dlx * dlx + dly * dly + dlz * dlz + dlw * dlw;
      if (dlSq >= r * r) continue;

      var dl = Math.sqrt(dlSq);
      var pen = r - dl;
      if (pen > maxPenOBB) {
        maxPenOBB = pen;
        if (dl < FW.EPSILON) {
          this._localN.set(0, 1, 0, 0);
        } else {
          this._localN.set(dlx / dl, dly / dl, dlz / dl, dlw / dl);
        }
        oMat.transformVector4(this._localN, outNormal);
      }
    }
    return maxPenOBB;
  }

  return 0;
};

FW.CharacterController4D.prototype._depenetrate = function (pos, colliders, checkGround) {
  var hitAny = false;
  var n = this._contactNormal;

  for (var iter = 0; iter < this.maxSlideIterations; iter++) {
    var maxPen = 0;
    var bestNx = 0, bestNy = 0, bestNz = 0, bestNw = 0;

    for (var i = 0; i < colliders.length; i++) {
      var other = colliders[i];
      if (!other || other === this.entity || !other.collider || other.collider.isTrigger) continue;
      var pen = this._testHypercapsuleOverlap(pos, other, n);
      if (pen > maxPen) {
        maxPen = pen;
        bestNx = n.x; bestNy = n.y; bestNz = n.z; bestNw = n.w;
      }
    }

    if (maxPen <= 0.0001) break;
    hitAny = true;

    // Enforce slopeLimit: steep walls strip Y-lift so character cannot climb vertical walls
    if (bestNy > 0 && bestNy < this.minSlopeY) {
      var horizLen = Math.sqrt(bestNx * bestNx + bestNz * bestNz + bestNw * bestNw);
      if (horizLen > FW.EPSILON) {
        bestNx /= horizLen;
        bestNy = 0;
        bestNz /= horizLen;
        bestNw /= horizLen;
      }
    }

    pos.x += bestNx * maxPen;
    pos.y += bestNy * maxPen;
    pos.z += bestNz * maxPen;
    pos.w += bestNw * maxPen;

    // Project velocity onto the 4D tangent hyperplane (Collide & Slide)
    var vn = this.velocity.x * bestNx + this.velocity.y * bestNy + this.velocity.z * bestNz + this.velocity.w * bestNw;
    if (vn < 0) {
      this.velocity.x -= vn * bestNx;
      this.velocity.y -= vn * bestNy;
      this.velocity.z -= vn * bestNz;
      this.velocity.w -= vn * bestNw;
    }

    if (checkGround && bestNy >= this.minSlopeY) {
      this.isGrounded = true;
      this.groundNormal.set(bestNx, bestNy, bestNz, bestNw);
    }
  }
  return hitAny;
};

/**
 * Moves the character in 4D space with horizontal (X, Z, W) input velocity, Y gravity,
 * 4D Collide & Slide, and automatic Step Offset stair climbing (Zero-GC).
 * @param {FW.Vector4} moveDelta4 Desired horizontal displacement `(dx, 0, dz, dw)` for this frame
 * @param {number} dt
 * @param {FW.Entity4D[]|FW.Scene4D|FW.Hexadecatree4D} worldSource
 */
FW.CharacterController4D.prototype.move = function (moveDelta4, dt, worldSource) {
  var pos = this.entity.position;
  var colliders;

  if (worldSource && typeof worldSource.queryHyperBox === 'function') {
    var reach = Math.max(this.height, this.radius * 2) + 2.5;
    this._queryExtents.set(reach, reach, reach, reach);
    colliders = worldSource.queryHyperBox(pos, this._queryExtents, this._candidates);
  } else if (worldSource && Array.isArray(worldSource.entities)) {
    colliders = worldSource.entities;
  } else {
    colliders = worldSource || [];
  }

  // 1) Horizontal 3-axis (X, Z, W) displacement with Step Offset climbing
  var dx = moveDelta4 ? moveDelta4.x : 0;
  var dz = moveDelta4 ? moveDelta4.z : 0;
  var dw = moveDelta4 ? moveDelta4.w : 0;
  var hasHorizMove = (dx * dx + dz * dz + dw * dw) > 1e-10;

  if (hasHorizMove) {
    this._savedPos.copy(pos);
    pos.x += dx;
    pos.z += dz;
    pos.w += dw;
    var blocked = this._depenetrate(pos, colliders, false);

    // Attempt step-up if blocked while grounded (or near ground) and stepOffset > 0
    if (blocked && this.stepOffset > 0 && (this.isGrounded || this.velocity.y <= 0.1)) {
      this._stepPos.copy(this._savedPos);
      this._stepPos.y += this.stepOffset;
      var hitCeiling = this._depenetrate(this._stepPos, colliders, false);
      if (!hitCeiling) {
        this._stepPos.x += dx;
        this._stepPos.z += dz;
        this._stepPos.w += dw;
        this._depenetrate(this._stepPos, colliders, false);

        // Snap down onto the step surface
        this._stepPos.y -= this.stepOffset;
        var steppedOn = this._depenetrate(this._stepPos, colliders, true);

        var origHorizSq = (pos.x - this._savedPos.x) * (pos.x - this._savedPos.x) +
                          (pos.z - this._savedPos.z) * (pos.z - this._savedPos.z) +
                          (pos.w - this._savedPos.w) * (pos.w - this._savedPos.w);
        var stepHorizSq = (this._stepPos.x - this._savedPos.x) * (this._stepPos.x - this._savedPos.x) +
                          (this._stepPos.z - this._savedPos.z) * (this._stepPos.z - this._savedPos.z) +
                          (this._stepPos.w - this._savedPos.w) * (this._stepPos.w - this._savedPos.w);

        if (steppedOn && stepHorizSq > origHorizSq + 1e-5 && this._stepPos.y >= this._savedPos.y - 0.02) {
          pos.copy(this._stepPos);
        }
      }
    }
  }

  // 2) Vertical Y-axis gravity & ground detection
  this.isGrounded = false;
  this.velocity.y += this.gravity * dt;
  pos.y += this.velocity.y * dt;
  this._depenetrate(pos, colliders, true);

  if (this.isGrounded && this.velocity.y < 0) {
    this.velocity.y = 0;
  }
  this.entity.velocity.copy(this.velocity);
};

/**
 * 4D Navigation Grid (X, Z, W 3-hyperplane grid + Y floor height) and 4D A* Pathfinding.
 * Enables AI agents to navigate around 3D walls by shifting along the 4th dimension (W-axis).
 * @class
 * @param {Object} [options]
 */
FW.NavGrid4D = function NavGrid4D(options) {
  var opts = options || {};
  this.minX = opts.minX !== undefined ? opts.minX : -10;
  this.maxX = opts.maxX !== undefined ? opts.maxX : 10;
  this.minZ = opts.minZ !== undefined ? opts.minZ : -10;
  this.maxZ = opts.maxZ !== undefined ? opts.maxZ : 10;
  this.minW = opts.minW !== undefined ? opts.minW : -4;
  this.maxW = opts.maxW !== undefined ? opts.maxW : 4;
  this.minY = opts.minY !== undefined ? opts.minY : -5;
  this.maxY = opts.maxY !== undefined ? opts.maxY : 15;
  this.cellSizeXZ = opts.cellSizeXZ || 1.0;
  this.cellSizeW = opts.cellSizeW || 1.0;
  this.maxStepHeight = opts.maxStepHeight !== undefined ? opts.maxStepHeight : 0.65;
  this.agentRadius = opts.agentRadius !== undefined ? opts.agentRadius : 0.35;
  this.agentHeight = opts.agentHeight !== undefined ? opts.agentHeight : 1.6;

  this.nx = 0;
  this.nz = 0;
  this.nw = 0;
  this.walkable = null;
  this.floorY = null;

  // Pre-allocated A* search arrays
  this._gScore = null;
  this._fScore = null;
  this._cameFrom = null;
  this._closed = null;
  this._openHeap = null;
  this._openCount = 0;

  this._rayOrigin = new FW.Vector4();
  this._rayDir = new FW.Vector4(0, -1, 0, 0);
  this._physics = new FW.Physics4D();
};

/**
 * Scans a Scene4D within `bounds4` and bakes walkable cells and floor Y-heights across (X, Z, W).
 * @param {FW.Scene4D} scene
 * @param {{min:FW.Vector4, max:FW.Vector4}} bounds4
 * @param {number} [cellSizeXZ=1.0]
 * @param {number} [cellSizeW=1.0]
 * @param {number} [maxStepHeight=0.65]
 */
FW.NavGrid4D.prototype.bakeFromScene4D = function (scene, bounds4, cellSizeXZ, cellSizeW, maxStepHeight) {
  if (bounds4 && bounds4.min && bounds4.max) {
    this.minX = bounds4.min.x; this.maxX = bounds4.max.x;
    this.minY = bounds4.min.y; this.maxY = bounds4.max.y;
    this.minZ = bounds4.min.z; this.maxZ = bounds4.max.z;
    this.minW = bounds4.min.w; this.maxW = bounds4.max.w;
  }
  if (cellSizeXZ !== undefined) this.cellSizeXZ = cellSizeXZ;
  if (cellSizeW !== undefined) this.cellSizeW = cellSizeW;
  if (maxStepHeight !== undefined) this.maxStepHeight = maxStepHeight;

  this.nx = Math.max(1, Math.ceil((this.maxX - this.minX) / this.cellSizeXZ));
  this.nz = Math.max(1, Math.ceil((this.maxZ - this.minZ) / this.cellSizeXZ));
  this.nw = Math.max(1, Math.ceil((this.maxW - this.minW) / this.cellSizeW));

  var total = this.nx * this.nz * this.nw;
  this.walkable = new Uint8Array(total);
  this.floorY = new Float32Array(total);
  this._gScore = new Float32Array(total);
  this._fScore = new Float32Array(total);
  this._cameFrom = new Int32Array(total);
  this._closed = new Uint8Array(total);
  this._openHeap = new Int32Array(total);

  var entities = scene && scene.entities ? scene.entities : [];
  var staticColliders = [];
  for (var e = 0; e < entities.length; e++) {
    var ent = entities[e];
    if (ent && ent.collider && ent.collider.isStatic && !ent.collider.isTrigger) {
      staticColliders.push(ent);
    }
  }

  var raySpan = (this.maxY - this.minY) + 1.0;
  this._rayDir.set(0, -1, 0, 0);

  for (var iw = 0; iw < this.nw; iw++) {
    var cw = this.minW + (iw + 0.5) * this.cellSizeW;
    for (var iz = 0; iz < this.nz; iz++) {
      var cz = this.minZ + (iz + 0.5) * this.cellSizeXZ;
      for (var ix = 0; ix < this.nx; ix++) {
        var cx = this.minX + (ix + 0.5) * this.cellSizeXZ;
        var idx = (iw * this.nz + iz) * this.nx + ix;

        this._rayOrigin.set(cx, this.maxY + 0.5, cz, cw);
        var hit = this._physics.raycast4D(this._rayOrigin, this._rayDir, raySpan, staticColliders);
        if (hit && hit.normal.y >= 0.65 && hit.point.y >= this.minY && hit.point.y <= this.maxY) {
          // Verify headroom clearance above floor
          var fy = hit.point.y;
          var blockedHead = false;
          for (var c = 0; c < staticColliders.length; c++) {
            var sc = staticColliders[c];
            if (sc === hit.entity) continue;
            if (this._pointBlocked(cx, fy + this.agentHeight * 0.55, cz, cw, sc)) {
              blockedHead = true;
              break;
            }
          }
          if (!blockedHead) {
            this.walkable[idx] = 1;
            this.floorY[idx] = fy;
          }
        }
      }
    }
  }
};

FW.NavGrid4D.prototype._pointBlocked = function (x, y, z, w, ent) {
  var col = ent.collider;
  var r = this.agentRadius;
  if (col.type === 'hypersphere') {
    var dx = x - ent.position.x, dy = y - ent.position.y, dz = z - ent.position.z, dw = w - ent.position.w;
    var rr = r + col.radius;
    return (dx * dx + dy * dy + dz * dz + dw * dw) < rr * rr;
  }
  if (col.type === 'aabb4d' || col.type === 'obb4d') {
    var he = col.halfExtents;
    return Math.abs(x - ent.position.x) < (he.x + r) &&
           Math.abs(y - ent.position.y) < (he.y + r * 0.5) &&
           Math.abs(z - ent.position.z) < (he.z + r) &&
           Math.abs(w - ent.position.w) < (he.w + r);
  }
  return false;
};

FW.NavGrid4D.prototype.worldToCell = function (vec4, outCell) {
  var ix = Math.max(0, Math.min(this.nx - 1, Math.floor((vec4.x - this.minX) / this.cellSizeXZ)));
  var iz = Math.max(0, Math.min(this.nz - 1, Math.floor((vec4.z - this.minZ) / this.cellSizeXZ)));
  var iw = Math.max(0, Math.min(this.nw - 1, Math.floor((vec4.w - this.minW) / this.cellSizeW)));
  if (outCell) {
    outCell.ix = ix; outCell.iz = iz; outCell.iw = iw;
    return outCell;
  }
  return { ix: ix, iz: iz, iw: iw };
};

FW.NavGrid4D.prototype.cellToWorld = function (ix, iz, iw, outVec4) {
  var idx = (iw * this.nz + iz) * this.nx + ix;
  var x = this.minX + (ix + 0.5) * this.cellSizeXZ;
  var y = (this.floorY && idx >= 0 && idx < this.floorY.length) ? this.floorY[idx] : this.minY;
  var z = this.minZ + (iz + 0.5) * this.cellSizeXZ;
  var w = this.minW + (iw + 0.5) * this.cellSizeW;
  return (outVec4 || new FW.Vector4()).set(x, y, z, w);
};

FW.NavGrid4D.prototype._findNearestWalkable = function (ix, iz, iw) {
  var idx0 = (iw * this.nz + iz) * this.nx + ix;
  if (this.walkable[idx0]) return idx0;
  for (var r = 1; r <= 4; r++) {
    for (var dw = -r; dw <= r; dw++) {
      var cw = iw + dw;
      if (cw < 0 || cw >= this.nw) continue;
      for (var dz = -r; dz <= r; dz++) {
        var cz = iz + dz;
        if (cz < 0 || cz >= this.nz) continue;
        for (var dx = -r; dx <= r; dx++) {
          var cx = ix + dx;
          if (cx < 0 || cx >= this.nx) continue;
          var idx = (cw * this.nz + cz) * this.nx + cx;
          if (this.walkable[idx]) return idx;
        }
      }
    }
  }
  return -1;
};

FW.NavGrid4D.prototype._heapPush = function (nodeIdx) {
  var heap = this._openHeap;
  var f = this._fScore;
  var i = this._openCount++;
  heap[i] = nodeIdx;
  while (i > 0) {
    var p = (i - 1) >> 1;
    if (f[heap[p]] <= f[heap[i]]) break;
    var tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp;
    i = p;
  }
};

FW.NavGrid4D.prototype._heapPop = function () {
  var heap = this._openHeap;
  var f = this._fScore;
  var top = heap[0];
  var n = --this._openCount;
  if (n > 0) {
    heap[0] = heap[n];
    var i = 0;
    while (true) {
      var l = (i << 1) + 1;
      var r = l + 1;
      var smallest = i;
      if (l < n && f[heap[l]] < f[heap[smallest]]) smallest = l;
      if (r < n && f[heap[r]] < f[heap[smallest]]) smallest = r;
      if (smallest === i) break;
      var tmp = heap[i]; heap[i] = heap[smallest]; heap[smallest] = tmp;
      i = smallest;
    }
  }
  return top;
};

/**
 * Checks 4D line-of-sight between two 4D waypoints across the baked NavGrid4D (Zero-GC).
 * @param {FW.Vector4} a
 * @param {FW.Vector4} b
 * @returns {boolean}
 */
FW.NavGrid4D.prototype.hasLineOfSight4D = function (a, b) {
  if (!this.walkable) return false;
  var dx = b.x - a.x, dz = b.z - a.z, dw = b.w - a.w;
  var dist = Math.sqrt(dx * dx + dz * dz + dw * dw);
  var step = Math.min(this.cellSizeXZ, this.cellSizeW) * 0.45;
  var steps = Math.max(1, Math.ceil(dist / step));
  var prevY = a.y;

  for (var i = 1; i <= steps; i++) {
    var t = i / steps;
    var px = a.x + dx * t;
    var pz = a.z + dz * t;
    var pw = a.w + dw * t;
    var ix = Math.max(0, Math.min(this.nx - 1, Math.floor((px - this.minX) / this.cellSizeXZ)));
    var iz = Math.max(0, Math.min(this.nz - 1, Math.floor((pz - this.minZ) / this.cellSizeXZ)));
    var iw = Math.max(0, Math.min(this.nw - 1, Math.floor((pw - this.minW) / this.cellSizeW)));
    var idx = (iw * this.nz + iz) * this.nx + ix;
    if (!this.walkable[idx]) return false;
    var fy = this.floorY[idx];
    if (Math.abs(fy - prevY) > this.maxStepHeight) return false;
    prevY = fy;
  }
  return true;
};

/**
 * Executes 4-dimensional A* pathfinding across (X, Z, W) with W-axis dimensional detour support
 * and 4D line-of-sight string-pulling smoothing.
 * @param {FW.Vector4} start4
 * @param {FW.Vector4} goal4
 * @returns {FW.Vector4[]} Array of 4D waypoints from start to goal (empty if unreachable)
 */
FW.NavGrid4D.prototype.findPath4D = function (start4, goal4) {
  if (!this.walkable) return [];
  var sc = this.worldToCell(start4);
  var gc = this.worldToCell(goal4);

  var startIdx = this._findNearestWalkable(sc.ix, sc.iz, sc.iw);
  var goalIdx = this._findNearestWalkable(gc.ix, gc.iz, gc.iw);
  if (startIdx === -1 || goalIdx === -1) return [];

  var total = this.nx * this.nz * this.nw;
  var gScore = this._gScore;
  var fScore = this._fScore;
  var cameFrom = this._cameFrom;
  var closed = this._closed;

  for (var i = 0; i < total; i++) {
    gScore[i] = Infinity;
    fScore[i] = Infinity;
    cameFrom[i] = -1;
    closed[i] = 0;
  }

  var nxz = this.nx * this.nz;
  var gIw = (goalIdx / nxz) | 0;
  var gRem = goalIdx - gIw * nxz;
  var gIz = (gRem / this.nx) | 0;
  var gIx = gRem - gIz * this.nx;

  gScore[startIdx] = 0;
  var sIw = (startIdx / nxz) | 0;
  var sRem = startIdx - sIw * nxz;
  var sIz = (sRem / this.nx) | 0;
  var sIx = sRem - sIz * this.nx;

  var h0x = (gIx - sIx) * this.cellSizeXZ;
  var h0z = (gIz - sIz) * this.cellSizeXZ;
  var h0w = (gIw - sIw) * this.cellSizeW;
  fScore[startIdx] = Math.sqrt(h0x * h0x + h0z * h0z + h0w * h0w);

  this._openCount = 0;
  this._heapPush(startIdx);

  var found = false;
  while (this._openCount > 0) {
    var cur = this._heapPop();
    if (cur === goalIdx) {
      found = true;
      break;
    }
    if (closed[cur]) continue;
    closed[cur] = 1;

    var cw = (cur / nxz) | 0;
    var rem = cur - cw * nxz;
    var cz = (rem / this.nx) | 0;
    var cx = rem - cz * this.nx;
    var curY = this.floorY[cur];
    var curG = gScore[cur];

    // 26 neighbors in 3D hyperplane (X, Z, W)
    for (var dw = -1; dw <= 1; dw++) {
      var nwIdx = cw + dw;
      if (nwIdx < 0 || nwIdx >= this.nw) continue;
      for (var dz = -1; dz <= 1; dz++) {
        var nzIdx = cz + dz;
        if (nzIdx < 0 || nzIdx >= this.nz) continue;
        for (var dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dz === 0 && dw === 0) continue;
          var nxIdx = cx + dx;
          if (nxIdx < 0 || nxIdx >= this.nx) continue;

          var nIdx = (nwIdx * this.nz + nzIdx) * this.nx + nxIdx;
          if (closed[nIdx] || !this.walkable[nIdx]) continue;

          var dyFloor = this.floorY[nIdx] - curY;
          if (Math.abs(dyFloor) > this.maxStepHeight) continue;

          var stepX = dx * this.cellSizeXZ;
          var stepZ = dz * this.cellSizeXZ;
          var stepW = dw * this.cellSizeW;
          var moveCost = Math.sqrt(stepX * stepX + dyFloor * dyFloor + stepZ * stepZ + stepW * stepW);
          var tentG = curG + moveCost;

          if (tentG < gScore[nIdx]) {
            cameFrom[nIdx] = cur;
            gScore[nIdx] = tentG;
            var hx = (gIx - nxIdx) * this.cellSizeXZ;
            var hz = (gIz - nzIdx) * this.cellSizeXZ;
            var hw = (gIw - nwIdx) * this.cellSizeW;
            fScore[nIdx] = tentG + Math.sqrt(hx * hx + hz * hz + hw * hw);
            this._heapPush(nIdx);
          }
        }
      }
    }
  }

  if (!found) return [];

  var rawPath = [];
  var trace = goalIdx;
  while (trace !== -1) {
    var tw = (trace / nxz) | 0;
    var trem = trace - tw * nxz;
    var tz = (trem / this.nx) | 0;
    var tx = trem - tz * this.nx;
    rawPath.push(this.cellToWorld(tx, tz, tw));
    trace = cameFrom[trace];
  }
  rawPath.reverse();
  if (rawPath.length > 0) {
    rawPath[rawPath.length - 1].set(goal4.x, this.floorY[goalIdx], goal4.z, goal4.w);
  }

  // 4D String-pulling line-of-sight smoothing
  if (rawPath.length <= 2) return rawPath;
  var smooth = [rawPath[0]];
  var anchor = 0;
  while (anchor < rawPath.length - 1) {
    var furthest = anchor + 1;
    for (var probe = rawPath.length - 1; probe > anchor + 1; probe--) {
      if (this.hasLineOfSight4D(rawPath[anchor], rawPath[probe])) {
        furthest = probe;
        break;
      }
    }
    smooth.push(rawPath[furthest]);
    anchor = furthest;
  }
  return smooth;
};

/**
 * Autonomous 4D Navigation Agent that follows a 4D path computed by NavGrid4D,
 * smoothly traversing X, Y, Z, and W coordinates (Zero-GC steering).
 * @class
 * @param {FW.Entity4D} entity
 * @param {FW.NavGrid4D} navGrid
 * @param {Object} [options]
 */
FW.NavAgent4D = function NavAgent4D(entity, navGrid, options) {
  var opts = options || {};
  this.entity = entity;
  this.navGrid = navGrid;
  this.speed = opts.speed !== undefined ? opts.speed : 3.5;
  this.wSpeed = opts.wSpeed !== undefined ? opts.wSpeed : 2.5;
  this.stoppingDistance = opts.stoppingDistance !== undefined ? opts.stoppingDistance : 0.25;
  this.heightOffset = opts.heightOffset !== undefined ? opts.heightOffset : 0.0;
  this.characterController = opts.characterController || null;

  this.path = [];
  this.waypointIndex = 0;
  this.hasDestination = false;
  this.destination = new FW.Vector4();
  this._moveScratch = new FW.Vector4();
};

/**
 * Computes a 4D path from the entity's current 4D position to `target4` and begins following it.
 * @param {FW.Vector4} target4
 * @returns {boolean} True if a valid 4D route was found
 */
FW.NavAgent4D.prototype.setDestination4D = function (target4) {
  this.destination.copy(target4);
  if (!this.navGrid) {
    this.hasDestination = false;
    return false;
  }
  this.path = this.navGrid.findPath4D(this.entity.position, target4);
  this.waypointIndex = 0;
  this.hasDestination = this.path.length > 0;
  return this.hasDestination;
};

/**
 * Clears the active path and stops agent movement.
 */
FW.NavAgent4D.prototype.stop = function () {
  this.path.length = 0;
  this.waypointIndex = 0;
  this.hasDestination = false;
};

/**
 * Advances the agent along its 4D waypoint path (Zero-GC).
 * @param {number} dt
 * @param {FW.Scene4D|FW.Entity4D[]} [worldSource]
 */
FW.NavAgent4D.prototype.update = function (dt, worldSource) {
  if (!this.hasDestination || this.waypointIndex >= this.path.length) {
    this.hasDestination = false;
    return;
  }

  var pos = this.entity.position;
  var wp = this.path[this.waypointIndex];
  var targetY = wp.y + this.heightOffset;

  var dx = wp.x - pos.x;
  var dy = targetY - pos.y;
  var dz = wp.z - pos.z;
  var dw = wp.w - pos.w;
  var dist4D = Math.sqrt(dx * dx + dy * dy + dz * dz + dw * dw);

  if (dist4D <= this.stoppingDistance) {
    this.waypointIndex++;
    if (this.waypointIndex >= this.path.length) {
      this.hasDestination = false;
      this.entity.velocity.set(0, 0, 0, 0);
      this.entity.emit('destinationReached', this.destination);
    }
    return;
  }

  var stepXZ = Math.min(Math.sqrt(dx * dx + dz * dz), this.speed * dt);
  var xzLen = Math.sqrt(dx * dx + dz * dz);
  var vx = xzLen > FW.EPSILON ? (dx / xzLen) * (stepXZ / Math.max(1e-5, dt)) : 0;
  var vz = xzLen > FW.EPSILON ? (dz / xzLen) * (stepXZ / Math.max(1e-5, dt)) : 0;

  var absW = Math.abs(dw);
  var stepW = Math.min(absW, this.wSpeed * dt);
  var vw = absW > FW.EPSILON ? (dw / absW) * (stepW / Math.max(1e-5, dt)) : 0;

  if (this.characterController) {
    this._moveScratch.set(vx * dt, 0, vz * dt, vw * dt);
    this.characterController.move(this._moveScratch, dt, worldSource);
  } else {
    pos.x += vx * dt;
    pos.z += vz * dt;
    pos.w += vw * dt;
    pos.y += dy * Math.min(1.0, dt * 10.0);
    this.entity.velocity.set(vx, 0, vz, vw);
  }
};

/**
 * 4D Spectral Post-Processing Pipeline using Ping-Pong WebGL Framebuffers (FBOs).
 * Features:
 * 1) 4D Spectral Bloom (bright-pass extraction + 2-pass separable Gaussian blur + additive composite)
 * 2) W-Shift Chromatic Aberration (cyan/magenta radial spectral dispersion proportional to camera W-velocity dW/dt)
 * @class
 * @param {FW.Renderer4D} renderer
 * @param {Object} [options]
 */
FW.PostProcessor4D = function PostProcessor4D(renderer, options) {
  var opts = options || {};
  this.renderer = renderer;
  this.gl = renderer.gl;
  this.enabled = true;

  this.bloomEnabled = opts.bloomEnabled !== undefined ? opts.bloomEnabled : true;
  this.bloomThreshold = opts.bloomThreshold !== undefined ? opts.bloomThreshold : 0.72;
  this.bloomIntensity = opts.bloomIntensity !== undefined ? opts.bloomIntensity : 0.85;

  this.chromaticAberrationEnabled = opts.chromaticAberrationEnabled !== undefined ? opts.chromaticAberrationEnabled : true;
  this.wVelocitySensitivity = opts.wVelocitySensitivity !== undefined ? opts.wVelocitySensitivity : 0.018;
  this.maxChromaticOffset = opts.maxChromaticOffset !== undefined ? opts.maxChromaticOffset : 0.035;

  this._width = 0;
  this._height = 0;
  this._lastCameraW = null;
  this._wVelocity = 0;
  this._capturing = false;

  this._sceneFBO = null;
  this._sceneTex = null;
  this._sceneDepth = null;
  this._pingFBO = null;
  this._pingTex = null;
  this._pongFBO = null;
  this._pongTex = null;

  this._initQuadAndShaders();
  this.resize(renderer.canvas.width || 800, renderer.canvas.height || 600);
};

FW.PostProcessor4D.prototype._initQuadAndShaders = function () {
  var gl = this.gl;
  var r = this.renderer;

  // Fullscreen triangle-strip quad (-1..1)
  this._quadVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, this._quadVBO);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1, 0, 0,
     1, -1, 1, 0,
    -1,  1, 0, 1,
     1,  1, 1, 1
  ]), gl.STATIC_DRAW);

  var quadVS = [
    'precision highp float;',
    'attribute vec2 aPos;',
    'attribute vec2 aUV;',
    'varying vec2 vUV;',
    'void main() {',
    '  vUV = aUV;',
    '  gl_Position = vec4(aPos, 0.0, 1.0);',
    '}'
  ].join('\n');

  var brightFS = [
    'precision highp float;',
    'varying vec2 vUV;',
    'uniform sampler2D uTexture;',
    'uniform float uThreshold;',
    'void main() {',
    '  vec3 c = texture2D(uTexture, vUV).rgb;',
    '  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));',
    '  float knee = smoothstep(uThreshold * 0.85, uThreshold * 1.25, lum);',
    '  gl_FragColor = vec4(c * knee, 1.0);',
    '}'
  ].join('\n');

  var blurFS = [
    'precision highp float;',
    'varying vec2 vUV;',
    'uniform sampler2D uTexture;',
    'uniform vec2 uDirection;',
    'void main() {',
    '  vec3 sum = texture2D(uTexture, vUV).rgb * 0.227027;',
    '  sum += texture2D(uTexture, vUV + uDirection * 1.384615).rgb * 0.316216;',
    '  sum += texture2D(uTexture, vUV - uDirection * 1.384615).rgb * 0.316216;',
    '  sum += texture2D(uTexture, vUV + uDirection * 3.230769).rgb * 0.070270;',
    '  sum += texture2D(uTexture, vUV - uDirection * 3.230769).rgb * 0.070270;',
    '  gl_FragColor = vec4(sum, 1.0);',
    '}'
  ].join('\n');

  var compositeFS = [
    'precision highp float;',
    'varying vec2 vUV;',
    'uniform sampler2D uSceneTex;',
    'uniform sampler2D uBloomTex;',
    'uniform float uBloomIntensity;',
    'uniform float uChromaticShift;',
    'uniform float uWVelocitySign;',
    'void main() {',
    '  vec2 centered = vUV - vec2(0.5);',
    '  float r2 = dot(centered, centered);',
    '  vec2 disp = centered * (uChromaticShift * (0.35 + r2 * 2.4));',
    '',
    '  vec3 sceneCol;',
    '  if (abs(uChromaticShift) > 0.00005) {',
    '    // Cyan (-W) vs Magenta (+W) 4D spectral dispersion',
    '    vec2 shiftDir = uWVelocitySign >= 0.0 ? disp : -disp;',
    '    float r = texture2D(uSceneTex, clamp(vUV + shiftDir, 0.001, 0.999)).r;',
    '    float g = texture2D(uSceneTex, vUV).g;',
    '    float b = texture2D(uSceneTex, clamp(vUV - shiftDir, 0.001, 0.999)).b;',
    '    sceneCol = vec3(r, g, b);',
    '  } else {',
    '    sceneCol = texture2D(uSceneTex, vUV).rgb;',
    '  }',
    '',
    '  vec3 bloomCol = texture2D(uBloomTex, vUV).rgb * uBloomIntensity;',
    '  vec3 finalCol = sceneCol + bloomCol;',
    '  gl_FragColor = vec4(finalCol, 1.0);',
    '}'
  ].join('\n');

  this._brightProg = r._createProgram(quadVS, brightFS);
  this._brightLoc = {
    aPos: gl.getAttribLocation(this._brightProg, 'aPos'),
    aUV: gl.getAttribLocation(this._brightProg, 'aUV'),
    uTexture: gl.getUniformLocation(this._brightProg, 'uTexture'),
    uThreshold: gl.getUniformLocation(this._brightProg, 'uThreshold')
  };

  this._blurProg = r._createProgram(quadVS, blurFS);
  this._blurLoc = {
    aPos: gl.getAttribLocation(this._blurProg, 'aPos'),
    aUV: gl.getAttribLocation(this._blurProg, 'aUV'),
    uTexture: gl.getUniformLocation(this._blurProg, 'uTexture'),
    uDirection: gl.getUniformLocation(this._blurProg, 'uDirection')
  };

  this._compProg = r._createProgram(quadVS, compositeFS);
  this._compLoc = {
    aPos: gl.getAttribLocation(this._compProg, 'aPos'),
    aUV: gl.getAttribLocation(this._compProg, 'aUV'),
    uSceneTex: gl.getUniformLocation(this._compProg, 'uSceneTex'),
    uBloomTex: gl.getUniformLocation(this._compProg, 'uBloomTex'),
    uBloomIntensity: gl.getUniformLocation(this._compProg, 'uBloomIntensity'),
    uChromaticShift: gl.getUniformLocation(this._compProg, 'uChromaticShift'),
    uWVelocitySign: gl.getUniformLocation(this._compProg, 'uWVelocitySign')
  };
};

FW.PostProcessor4D.prototype._createColorFBO = function (w, h, withDepth) {
  var gl = this.gl;
  var fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);

  var tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

  var depth = null;
  if (withDepth) {
    depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fbo: fbo, tex: tex, depth: depth };
};

FW.PostProcessor4D.prototype._destroyFBOs = function () {
  var gl = this.gl;
  if (!gl) return;
  if (this._sceneFBO) gl.deleteFramebuffer(this._sceneFBO);
  if (this._sceneTex) gl.deleteTexture(this._sceneTex);
  if (this._sceneDepth) gl.deleteRenderbuffer(this._sceneDepth);
  if (this._pingFBO) gl.deleteFramebuffer(this._pingFBO);
  if (this._pingTex) gl.deleteTexture(this._pingTex);
  if (this._pongFBO) gl.deleteFramebuffer(this._pongFBO);
  if (this._pongTex) gl.deleteTexture(this._pongTex);
  this._sceneFBO = null;
  this._pingFBO = null;
  this._pongFBO = null;
};

/**
 * Resizes internal scene and half-resolution ping-pong bloom FBOs.
 * @param {number} width
 * @param {number} height
 */
FW.PostProcessor4D.prototype.resize = function (width, height) {
  var w = Math.max(1, Math.floor(width));
  var h = Math.max(1, Math.floor(height));
  if (w === this._width && h === this._height && this._sceneFBO) return;

  this._width = w;
  this._height = h;
  this._destroyFBOs();

  var sceneTarget = this._createColorFBO(w, h, true);
  this._sceneFBO = sceneTarget.fbo;
  this._sceneTex = sceneTarget.tex;
  this._sceneDepth = sceneTarget.depth;

  var bw = Math.max(1, w >> 1);
  var bh = Math.max(1, h >> 1);
  var ping = this._createColorFBO(bw, bh, false);
  this._pingFBO = ping.fbo;
  this._pingTex = ping.tex;

  var pong = this._createColorFBO(bw, bh, false);
  this._pongFBO = pong.fbo;
  this._pongTex = pong.tex;
};

/**
 * Updates smoothed camera W-axis velocity dW/dt for W-Shift Chromatic Aberration (Zero-GC).
 * @param {number} cameraW
 * @param {number} [dt=0.0166667]
 */
FW.PostProcessor4D.prototype.updateWVelocity = function (cameraW, dt) {
  var deltaT = dt && dt > 1e-5 ? dt : (1 / 60);
  if (this._lastCameraW === null) {
    this._lastCameraW = cameraW;
    this._wVelocity = 0;
    return;
  }
  var instVel = (cameraW - this._lastCameraW) / deltaT;
  this._lastCameraW = cameraW;
  this._wVelocity += (instVel - this._wVelocity) * 0.28;
};

/**
 * Binds the offscreen scene FBO before rendering the 4D scene.
 */
FW.PostProcessor4D.prototype.beginCapture = function () {
  if (!this.enabled || this.renderer.contextLost) return;
  var gl = this.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, this._sceneFBO);
  gl.viewport(0, 0, this._width, this._height);
  this._capturing = true;
};

FW.PostProcessor4D.prototype._bindQuadAttribs = function (loc) {
  var gl = this.gl;
  gl.bindBuffer(gl.ARRAY_BUFFER, this._quadVBO);
  gl.enableVertexAttribArray(loc.aPos);
  gl.vertexAttribPointer(loc.aPos, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(loc.aUV);
  gl.vertexAttribPointer(loc.aUV, 2, gl.FLOAT, false, 16, 8);
};

/**
 * Executes the 4D Spectral Bloom & W-Shift Chromatic Aberration passes and outputs to the screen.
 */
FW.PostProcessor4D.prototype.endCaptureAndRender = function () {
  if (!this._capturing || this.renderer.contextLost) return;
  this._capturing = false;

  var gl = this.gl;
  var bw = Math.max(1, this._width >> 1);
  var bh = Math.max(1, this._height >> 1);

  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);

  // Pass 1: Bright-pass extraction into Ping FBO
  gl.bindFramebuffer(gl.FRAMEBUFFER, this._pingFBO);
  gl.viewport(0, 0, bw, bh);
  gl.useProgram(this._brightProg);
  this._bindQuadAttribs(this._brightLoc);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, this._sceneTex);
  gl.uniform1i(this._brightLoc.uTexture, 0);
  gl.uniform1f(this._brightLoc.uThreshold, this.bloomEnabled ? this.bloomThreshold : 99.0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  this.renderer.stats.drawCalls++;

  // Pass 2 & 3: 2-Pass Separable Gaussian Blur (Ping -> Pong -> Ping)
  if (this.bloomEnabled && this.bloomIntensity > 0.001) {
    gl.useProgram(this._blurProg);
    this._bindQuadAttribs(this._blurLoc);
    gl.uniform1i(this._blurLoc.uTexture, 0);

    // Horizontal blur
    gl.bindFramebuffer(gl.FRAMEBUFFER, this._pongFBO);
    gl.bindTexture(gl.TEXTURE_2D, this._pingTex);
    gl.uniform2f(this._blurLoc.uDirection, 1.0 / bw, 0.0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Vertical blur
    gl.bindFramebuffer(gl.FRAMEBUFFER, this._pingFBO);
    gl.bindTexture(gl.TEXTURE_2D, this._pongTex);
    gl.uniform2f(this._blurLoc.uDirection, 0.0, 1.0 / bh);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.renderer.stats.drawCalls += 2;
  }

  // Pass 4: Final Composite + W-Shift Chromatic Aberration to default screen framebuffer
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, this._width, this._height);
  gl.useProgram(this._compProg);
  this._bindQuadAttribs(this._compLoc);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, this._sceneTex);
  gl.uniform1i(this._compLoc.uSceneTex, 0);

  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, this._pingTex);
  gl.uniform1i(this._compLoc.uBloomTex, 1);

  gl.uniform1f(this._compLoc.uBloomIntensity, this.bloomEnabled ? this.bloomIntensity : 0.0);

  var shift = 0.0;
  if (this.chromaticAberrationEnabled) {
    shift = Math.min(this.maxChromaticOffset, Math.abs(this._wVelocity) * this.wVelocitySensitivity);
  }
  gl.uniform1f(this._compLoc.uChromaticShift, shift);
  gl.uniform1f(this._compLoc.uWVelocitySign, this._wVelocity >= 0 ? 1.0 : -1.0);

  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  this.renderer.stats.drawCalls++;

  gl.enable(gl.DEPTH_TEST);
};

/**
 * Releases all WebGL FBOs, textures, renderbuffers, and shader programs.
 */
FW.PostProcessor4D.prototype.dispose = function () {
  var gl = this.gl;
  this._destroyFBOs();
  if (gl && !this.renderer.contextLost) {
    if (this._quadVBO) gl.deleteBuffer(this._quadVBO);
    if (this._brightProg) gl.deleteProgram(this._brightProg);
    if (this._blurProg) gl.deleteProgram(this._blurProg);
    if (this._compProg) gl.deleteProgram(this._compProg);
  }
  this._quadVBO = null;
  this._brightProg = null;
  this._blurProg = null;
  this._compProg = null;
};

// Integrate PostProcessor4D into Renderer4D and Scene4D lifecycle
FW.Renderer4D.prototype.enablePostProcessing = function (options) {
  if (!this.postProcessor) {
    this.postProcessor = new FW.PostProcessor4D(this, options);
  } else {
    this.postProcessor.enabled = true;
  }
  return this.postProcessor;
};

var _BaseSetSize = FW.Renderer4D.prototype.setSize;
FW.Renderer4D.prototype.setSize = function (width, height) {
  _BaseSetSize.call(this, width, height);
  if (this.postProcessor) {
    this.postProcessor.resize(this.canvas.width, this.canvas.height);
  }
};

var _BaseRendererDispose = FW.Renderer4D.prototype.dispose;
FW.Renderer4D.prototype.dispose = function () {
  if (this.postProcessor) {
    this.postProcessor.dispose();
    this.postProcessor = null;
  }
  _BaseRendererDispose.call(this);
};

var _BaseSceneRender = FW.Scene4D.prototype.onRender;
FW.Scene4D.prototype.onRender = function (renderer) {
  var pp = renderer && renderer.postProcessor && renderer.postProcessor.enabled ? renderer.postProcessor : null;
  if (pp) {
    pp.updateWVelocity(this.camera ? this.camera.w : 0);
    pp.beginCapture();
  }
  _BaseSceneRender.call(this, renderer);
  if (pp) {
    pp.endCaptureAndRender();
  }
};

// ============================================================================
// 12. 4D CONTINUOUS TERRAIN HYPERFIELD (FW.HyperTerrain4D)
// ============================================================================

/**
 * 4D Continuous Terrain Hyperfield (`y = f(x, z, w)`).
 * Evaluates terrain elevation across 3 spatial axes (X, Z, W) simultaneously, generating
 * real-time dynamic 3D heightfield slices with true 4D surface normals
 * `Normal4D = normalize(-dY/dx, 1, -dY/dz, -dY/dw)` and Zero-GC vertex updates.
 * @class
 * @param {Object} [options]
 */
FW.HyperTerrain4D = function HyperTerrain4D(options) {
  var opts = options || {};
  this.width = opts.width !== undefined ? opts.width : 32.0;
  this.depth = opts.depth !== undefined ? opts.depth : 32.0;
  this.segmentsX = Math.max(2, (opts.segmentsX !== undefined ? opts.segmentsX : 48) | 0);
  this.segmentsZ = Math.max(2, (opts.segmentsZ !== undefined ? opts.segmentsZ : 48) | 0);
  this.heightScale = opts.heightScale !== undefined ? opts.heightScale : 3.2;
  this.noiseScale = opts.noiseScale !== undefined ? opts.noiseScale : 0.14;
  this.octaves = opts.octaves !== undefined ? Math.max(1, Math.min(6, opts.octaves | 0)) : 4;
  this.lacunarity = opts.lacunarity !== undefined ? opts.lacunarity : 2.05;
  this.gain = opts.gain !== undefined ? opts.gain : 0.5;
  this.seed = opts.seed !== undefined ? opts.seed : 42.19;
  this.heightFn = typeof opts.heightFn === 'function' ? opts.heightFn : null;

  this.position = opts.position ? opts.position.clone() : new FW.Vector4(0, 0, 0, 0);
  this.material = opts.material || new FW.Material4D({
    baseColor: [0.18, 0.52, 0.68],
    coolColor: [0.12, 0.36, 0.88],
    warmColor: [0.85, 0.34, 0.56],
    rimColor: [0.45, 0.92, 1.0],
    rimPower: 2.6,
    rimIntensity: 0.75,
    wRange: 2.0,
    opacity: 1.0,
    ambient: 0.28,
    castWShadow: false
  });

  this.visible = opts.visible !== undefined ? !!opts.visible : true;
  this.friction = opts.friction !== undefined ? opts.friction : 0.88;
  this.restitution = opts.restitution !== undefined ? opts.restitution : 0.05;
  this.slopeSlideThreshold = opts.slopeSlideThreshold !== undefined ? opts.slopeSlideThreshold : 0.65;
  this.gradEpsilon = opts.gradEpsilon !== undefined ? opts.gradEpsilon : 0.08;
  this.wUpdateThreshold = opts.wUpdateThreshold !== undefined ? opts.wUpdateThreshold : 1e-4;
  this.isHyperTerrain4D = true;

  this.cols = this.segmentsX + 1;
  this.rows = this.segmentsZ + 1;
  this.gridVertexCount = this.cols * this.rows;
  this.triangleCount = this.segmentsX * this.segmentsZ * 2;
  this.vertexCount = this.triangleCount * 3;
  // Matches Renderer4D meshProgram VBO layout: pos(3) + normal4D(4) + rimFactor(1) + deltaW(1) = 9 floats
  this.stride = 9;

  // Pre-allocated Zero-GC CPU buffers
  this._gridHeights = new Float32Array(this.gridVertexCount);
  this._gridNormals = new Float32Array(this.gridVertexCount * 4);
  this._gridDeltaW = new Float32Array(this.gridVertexCount);
  this.vertexBuffer = new Float32Array(this.vertexCount * this.stride);

  this._lastSliceW = NaN;
  this._lastSliceNx = NaN;
  this._lastSliceNy = NaN;
  this._lastSliceNz = NaN;
  this._lastSliceNw = NaN;
  this._dirty = true;

  // Zero-GC scratch objects
  this._surfaceSample = {
    height: 0,
    normal: new FW.Vector4(0, 1, 0, 0),
    deltaW: 0
  };
  this._defaultSliceNormal = new FW.Vector4(0, 0, 0, 1);
  this._defaultCamPos = new FW.Vector4(0, 0, 0, 0);

  this._gpuVBO = null;
  this._gpuGL = null;

  // Initial mesh build at terrain's base W coordinate
  this.updateForW(this.position.w);
};

FW.EventEmitter.mixin(FW.HyperTerrain4D);

/**
 * Evaluates the multi-octave 4D fBm terrain height or user-provided `heightFn(x, z, w)`
 * at world coordinates `(x, z, w)` (Zero-GC).
 * @param {number} x World X
 * @param {number} z World Z
 * @param {number} w World W
 * @returns {number} World Y elevation
 */
FW.HyperTerrain4D.prototype.getHeightAt = function (x, z, w) {
  if (this.heightFn !== null) {
    return this.position.y + this.heightFn(x, z, w);
  }

  var ns = this.noiseScale;
  var lx = (x - this.position.x) * ns;
  var lz = (z - this.position.z) * ns;
  var lw = (w - this.position.w) * ns;

  var sum = 0.0;
  var amp = 0.5;
  var freq = 1.0;
  var norm = 0.0;
  var gain = this.gain;
  var lac = this.lacunarity;
  var sd = this.seed;

  for (var i = 0; i < this.octaves; i++) {
    var n = FW.HyperTexture4D.noise4D(
      lx * freq,
      0.0,
      lz * freq,
      lw * freq,
      sd + i * 29.3
    );
    // Ridged + smooth blend for dramatic 4D mountain ridges and dimensional bridges
    var ridge = 1.0 - Math.abs(n);
    var combined = n * 0.65 + (ridge * ridge - 0.35) * 0.35;
    sum += amp * combined;
    norm += amp;
    amp *= gain;
    freq *= lac;
  }

  var hNorm = norm > 0 ? (sum / norm) : 0.0;
  return this.position.y + hNorm * this.heightScale;
};

/**
 * Samples terrain elevation `Y` and true 4D unit surface normal
 * `Normal4D = normalize(-dY/dx, 1, -dY/dz, -dY/dw)` at `(x, z, w)` into `outResult` (Zero-GC).
 * @param {number} x
 * @param {number} z
 * @param {number} w
 * @param {{height:number, normal:FW.Vector4, deltaW?:number}} [outResult]
 * @returns {{height:number, normal:FW.Vector4, deltaW:number}}
 */
FW.HyperTerrain4D.prototype.sampleSurface4D = function (x, z, w, outResult) {
  var res = outResult || this._surfaceSample;
  if (!res.normal) res.normal = new FW.Vector4(0, 1, 0, 0);

  var eps = this.gradEpsilon;
  var inv2Eps = 0.5 / eps;

  var hCenter = this.getHeightAt(x, z, w);
  var dydx = (this.getHeightAt(x + eps, z, w) - this.getHeightAt(x - eps, z, w)) * inv2Eps;
  var dydz = (this.getHeightAt(x, z + eps, w) - this.getHeightAt(x, z - eps, w)) * inv2Eps;
  var dydw = (this.getHeightAt(x, z, w + eps) - this.getHeightAt(x, z, w - eps)) * inv2Eps;

  var nx = -dydx;
  var ny = 1.0;
  var nz = -dydz;
  var nw = -dydw;
  var len = Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw) || 1.0;
  var invLen = 1.0 / len;

  res.height = hCenter;
  res.normal.set(nx * invLen, ny * invLen, nz * invLen, nw * invLen);
  res.deltaW = w - this.position.w;
  return res;
};

/**
 * Forces terrain vertex regeneration on the next `updateForW` or `render` call.
 */
FW.HyperTerrain4D.prototype.markDirty = function () {
  this._dirty = true;
};

/**
 * Dynamically re-slices and re-meshes the 4D terrain heightfield in place for `cameraWOrCamera`
 * (accepts either a numeric `cameraW` or a `FW.Camera4D` with tilted slice hyperplane) (Zero-GC).
 * @param {number|FW.Camera4D} cameraWOrCamera
 * @returns {boolean} True if mesh vertices were rebuilt this call
 */
FW.HyperTerrain4D.prototype.updateForW = function (cameraWOrCamera) {
  var isCam = typeof cameraWOrCamera === 'object' && cameraWOrCamera !== null;
  var camPos = isCam ? cameraWOrCamera.getEffectivePosition() : this._defaultCamPos.set(0, 0, 0, cameraWOrCamera || 0);
  var sliceN = isCam ? cameraWOrCamera.getSliceNormal() : this._defaultSliceNormal;

  var cpx = camPos.x, cpy = camPos.y, cpz = camPos.z, cpw = camPos.w;
  var nxS = sliceN.x, nyS = sliceN.y, nzS = sliceN.z, nwS = sliceN.w;
  if (Math.abs(nwS) < 0.08) {
    nwS = nwS >= 0 ? 0.08 : -0.08;
  }

  var thresh = this.wUpdateThreshold;
  if (!this._dirty &&
      Math.abs(cpw - this._lastSliceW) <= thresh &&
      Math.abs(nxS - this._lastSliceNx) <= thresh &&
      Math.abs(nyS - this._lastSliceNy) <= thresh &&
      Math.abs(nzS - this._lastSliceNz) <= thresh &&
      Math.abs(nwS - this._lastSliceNw) <= thresh) {
    return false;
  }

  this._lastSliceW = cpw;
  this._lastSliceNx = nxS;
  this._lastSliceNy = nyS;
  this._lastSliceNz = nzS;
  this._lastSliceNw = nwS;
  this._dirty = false;

  var cols = this.cols;
  var rows = this.rows;
  var segX = this.segmentsX;
  var segZ = this.segmentsZ;
  var halfW = this.width * 0.5;
  var halfD = this.depth * 0.5;
  var stepX = this.width / segX;
  var stepZ = this.depth / segZ;
  var ox = this.position.x;
  var oy = this.position.y;
  var oz = this.position.z;
  var ow = this.position.w;

  var eps = this.gradEpsilon;
  var inv2Eps = 0.5 / eps;
  var gHeights = this._gridHeights;
  var gNormals = this._gridNormals;
  var gDeltaW = this._gridDeltaW;

  var isTilted = (Math.abs(nxS) + Math.abs(nyS) + Math.abs(nzS)) > 1e-5;

  // 1) Evaluate elevation Y, 4D gradient (-dY/dx, 1, -dY/dz, -dY/dw), and W-spectral delta on grid nodes
  for (var iz = 0; iz < rows; iz++) {
    var wz = oz - halfD + iz * stepZ;
    for (var ix = 0; ix < cols; ix++) {
      var wx = ox - halfW + ix * stepX;
      var gIdx = iz * cols + ix;

      // Solve hyperplane intersection w(x, z) when camera hyperplane is tilted in XW/YW/ZW
      var sliceW = cpw;
      if (isTilted) {
        sliceW = cpw - ((wx - cpx) * nxS + (oy - cpy) * nyS + (wz - cpz) * nzS) / nwS;
      }

      var hC = this.getHeightAt(wx, wz, sliceW);
      if (isTilted && Math.abs(nyS) > 1e-5) {
        sliceW = cpw - ((wx - cpx) * nxS + (hC - cpy) * nyS + (wz - cpz) * nzS) / nwS;
        hC = this.getHeightAt(wx, wz, sliceW);
      }

      var dydx = (this.getHeightAt(wx + eps, wz, sliceW) - this.getHeightAt(wx - eps, wz, sliceW)) * inv2Eps;
      var dydz = (this.getHeightAt(wx, wz + eps, sliceW) - this.getHeightAt(wx, wz - eps, sliceW)) * inv2Eps;
      var dydw = (this.getHeightAt(wx, wz, sliceW + eps) - this.getHeightAt(wx, wz, sliceW - eps)) * inv2Eps;

      var nx = -dydx;
      var ny = 1.0;
      var nz = -dydz;
      var nw = -dydw;
      var len = Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw) || 1.0;
      var invLen = 1.0 / len;

      gHeights[gIdx] = hC;
      var nBase = gIdx * 4;
      gNormals[nBase] = nx * invLen;
      gNormals[nBase + 1] = ny * invLen;
      gNormals[nBase + 2] = nz * invLen;
      gNormals[nBase + 3] = nw * invLen;

      // Combine geometric W offset and local W-slope (-dY/dw) so W-inclines shift spectral hue
      gDeltaW[gIdx] = (sliceW - ow) - dydw * 0.45;
    }
  }

  // 2) Emit indexed grid quads as 2 CCW triangles per cell into pre-allocated VBO layout
  var out = this.vertexBuffer;
  var vCursor = 0;

  for (var cz = 0; cz < segZ; cz++) {
    var z0 = oz - halfD + cz * stepZ;
    var z1 = z0 + stepZ;
    for (var cx = 0; cx < segX; cx++) {
      var x0 = ox - halfW + cx * stepX;
      var x1 = x0 + stepX;

      var i00 = cz * cols + cx;
      var i10 = i00 + 1;
      var i01 = (cz + 1) * cols + cx;
      var i11 = i01 + 1;

      // Triangle 1: (x0,z0) -> (x0,z1) -> (x1,z1)
      vCursor = this._writeTerrainVertex(out, vCursor, x0, gHeights[i00], z0, gNormals, i00 * 4, 0.5, gDeltaW[i00]);
      vCursor = this._writeTerrainVertex(out, vCursor, x0, gHeights[i01], z1, gNormals, i01 * 4, 0.5, gDeltaW[i01]);
      vCursor = this._writeTerrainVertex(out, vCursor, x1, gHeights[i11], z1, gNormals, i11 * 4, 0.5, gDeltaW[i11]);

      // Triangle 2: (x0,z0) -> (x1,z1) -> (x1,z0)
      vCursor = this._writeTerrainVertex(out, vCursor, x0, gHeights[i00], z0, gNormals, i00 * 4, 0.5, gDeltaW[i00]);
      vCursor = this._writeTerrainVertex(out, vCursor, x1, gHeights[i11], z1, gNormals, i11 * 4, 0.5, gDeltaW[i11]);
      vCursor = this._writeTerrainVertex(out, vCursor, x1, gHeights[i10], z0, gNormals, i10 * 4, 0.5, gDeltaW[i10]);
    }
  }

  return true;
};

FW.HyperTerrain4D.prototype._writeTerrainVertex = function (
  out, base, x, y, z, gNormals, nOff, edgeFactor, deltaW
) {
  out[base] = x;
  out[base + 1] = y;
  out[base + 2] = z;
  out[base + 3] = gNormals[nOff];
  out[base + 4] = gNormals[nOff + 1];
  out[base + 5] = gNormals[nOff + 2];
  out[base + 6] = gNormals[nOff + 3];
  out[base + 7] = edgeFactor;
  out[base + 8] = deltaW;
  return base + 9;
};

/**
 * Resolves 4D terrain collision, slope sliding, friction, and W-axis uplift push-out
 * for an `Entity4D` or `CharacterController4D` (Zero-GC).
 * @param {FW.Entity4D|FW.CharacterController4D} target
 * @param {number} [dt=0.0166667]
 * @returns {boolean} True if in contact with the 4D terrain surface
 */
FW.HyperTerrain4D.prototype.resolveEntity = function (target, dt) {
  if (!target) return false;
  var deltaT = dt !== undefined ? dt : (1 / 60);
  var isController = !!(target.entity && target.move && target.height !== undefined);
  var ent = isController ? target.entity : target;
  if (!ent || !ent.position) return false;

  var col = ent.collider;
  if (!isController && col && (col.isStatic || col.isTrigger)) return false;

  var px = ent.position.x;
  var py = ent.position.y;
  var pz = ent.position.z;
  var pw = ent.position.w;

  var halfW = this.width * 0.5;
  var halfD = this.depth * 0.5;
  if (px < this.position.x - halfW || px > this.position.x + halfW ||
      pz < this.position.z - halfD || pz > this.position.z + halfD) {
    return false;
  }

  // Determine bottom support offset along Y
  var bottomOffset = 0;
  if (isController) {
    bottomOffset = target.height * 0.5;
  } else if (col) {
    if (col.type === 'hypersphere') bottomOffset = col.radius;
    else if (col.type === 'aabb4d' || col.type === 'obb4d') bottomOffset = col.halfExtents.y;
  }

  var surf = this.sampleSurface4D(px, pz, pw, this._surfaceSample);
  var footY = py - bottomOffset;
  var penetration = surf.height - footY;

  if (penetration < -0.005) {
    return false;
  }

  var n = surf.normal;
  var nx = n.x, ny = n.y, nz = n.z, nw = n.w;

  if (penetration > 0) {
    // Push entity up out of rising 4D terrain (including W-axis ridge uplift)
    ent.position.y = surf.height + bottomOffset;
  }

  if (isController) {
    var minSlopeY = target.minSlopeY !== undefined ? target.minSlopeY : 0.707;
    if (ny >= minSlopeY) {
      target.isGrounded = true;
      target.groundNormal.copy(n);
      if (target.velocity.y < 0) target.velocity.y = 0;
      ent.velocity.y = target.velocity.y;
    } else {
      // Steep 4D slope: slide down along tangent hyperplane
      var vnCtrl = target.velocity.x * nx + target.velocity.y * ny + target.velocity.z * nz + target.velocity.w * nw;
      if (vnCtrl < 0) {
        target.velocity.x -= vnCtrl * nx;
        target.velocity.y -= vnCtrl * ny;
        target.velocity.z -= vnCtrl * nz;
        target.velocity.w -= vnCtrl * nw;
      }
      target.velocity.x += nx * (9.8 * deltaT);
      target.velocity.z += nz * (9.8 * deltaT);
      target.velocity.w += nw * (9.8 * deltaT);
      ent.velocity.copy(target.velocity);
    }
    ent.emit('terrainContact', this, surf);
    return true;
  }

  // Standard Entity4D rigid-body response against 4D normal (nx, ny, nz, nw)
  var vx = ent.velocity.x;
  var vy = ent.velocity.y;
  var vz = ent.velocity.z;
  var vw = ent.velocity.w;
  var vn = vx * nx + vy * ny + vz * nz + vw * nw;

  if (vn < 0) {
    var rest = col && col.restitution !== undefined ? Math.max(this.restitution, col.restitution) : this.restitution;
    var impulse = -(1.0 + rest) * vn;
    vx += impulse * nx;
    vy += impulse * ny;
    vz += impulse * nz;
    vw += impulse * nw;

    // Tangential surface friction in X, Z, W
    var newVn = vx * nx + vy * ny + vz * nz + vw * nw;
    var tx = vx - newVn * nx;
    var ty = vy - newVn * ny;
    var tz = vz - newVn * nz;
    var tw = vw - newVn * nw;
    var damp = Math.pow(this.friction, deltaT * 60);

    ent.velocity.set(
      newVn * nx + tx * damp,
      newVn * ny + ty * damp,
      newVn * nz + tz * damp,
      newVn * nw + tw * damp
    );
  }

  // Steep slope gravity slide across X, Z, and W
  if (ny < this.slopeSlideThreshold) {
    var slideAccel = 9.8 * (1.0 - ny) * deltaT;
    ent.velocity.x += nx * slideAccel;
    ent.velocity.z += nz * slideAccel;
    ent.velocity.w += nw * slideAccel;
  }

  ent.emit('terrainContact', this, surf);
  return true;
};

/**
 * Renders this 4D continuous terrain hyperfield via `Renderer4D.meshProgram` (Zero-GC).
 * Automatically updates the 4D slice heightfield when the camera moves in W or tilts its hyperplane.
 * @param {FW.Renderer4D} renderer
 * @param {FW.Camera4D} camera
 */
FW.HyperTerrain4D.prototype.render = function (renderer, camera) {
  if (!renderer || renderer.contextLost || !this.visible || this.vertexCount <= 0) return;

  var rebuilt = this.updateForW(camera);
  var gl = renderer.gl;

  if (!this._gpuVBO || this._gpuGL !== gl) {
    this._gpuVBO = gl.createBuffer();
    this._gpuGL = gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this._gpuVBO);
    gl.bufferData(gl.ARRAY_BUFFER, this.vertexBuffer, gl.DYNAMIC_DRAW);
  } else if (rebuilt) {
    gl.bindBuffer(gl.ARRAY_BUFFER, this._gpuVBO);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.vertexBuffer);
  } else {
    gl.bindBuffer(gl.ARRAY_BUFFER, this._gpuVBO);
  }

  var vp = camera.getViewProjectionMatrix();
  var camPos = camera.getEffectivePosition();
  var mat = this.material || renderer.defaultMaterial;

  renderer._currentSliceW = camPos.w;
  gl.useProgram(renderer.meshProgram);
  gl.uniformMatrix4fv(renderer.meshLoc.uViewProj, false, vp.elements);
  gl.uniform3f(renderer.meshLoc.uCameraPos, camPos.x, camPos.y, camPos.z);
  gl.uniform4f(
    renderer.meshLoc.uLightDir4D,
    renderer.lightDir4D.x, renderer.lightDir4D.y, renderer.lightDir4D.z, renderer.lightDir4D.w
  );

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(mat.opacity >= 0.999);

  var byteStride = this.stride * 4;
  gl.enableVertexAttribArray(renderer.meshLoc.aPosition);
  gl.vertexAttribPointer(renderer.meshLoc.aPosition, 3, gl.FLOAT, false, byteStride, 0);
  gl.enableVertexAttribArray(renderer.meshLoc.aNormal4D);
  gl.vertexAttribPointer(renderer.meshLoc.aNormal4D, 4, gl.FLOAT, false, byteStride, 3 * 4);
  gl.enableVertexAttribArray(renderer.meshLoc.aEdgeFactor);
  gl.vertexAttribPointer(renderer.meshLoc.aEdgeFactor, 1, gl.FLOAT, false, byteStride, 7 * 4);
  gl.enableVertexAttribArray(renderer.meshLoc.aDeltaW);
  gl.vertexAttribPointer(renderer.meshLoc.aDeltaW, 1, gl.FLOAT, false, byteStride, 8 * 4);

  gl.uniform1f(renderer.meshLoc.uSliceW, camPos.w);
  gl.uniform1f(renderer.meshLoc.uEmissive, mat.emissiveIntensity || 0.0);

  var ht = mat.hyperTexture;
  if (ht) {
    gl.uniform1i(renderer.meshLoc.uTexEnabled, 1);
    gl.uniform1i(renderer.meshLoc.uTexType, ht.getTypeId());
    gl.uniform1f(renderer.meshLoc.uTexScale4D, mat.textureScale4D !== undefined ? mat.textureScale4D : ht.scale);
    gl.uniform1f(renderer.meshLoc.uBumpStrength4D, mat.bumpStrength4D !== undefined ? mat.bumpStrength4D : ht.bumpStrength);
    gl.uniform1f(renderer.meshLoc.uTexPhaseW, (ht.wPhaseOffset || 0) + (ht._time || 0));
    gl.uniform1f(renderer.meshLoc.uTexContrast, ht.contrast !== undefined ? ht.contrast : 1.25);
    gl.uniform1f(renderer.meshLoc.uTexSeed, ht.seed !== undefined ? ht.seed : 13.37);
    gl.uniform3fv(renderer.meshLoc.uTexSecondaryColor, ht.secondaryColor);
  } else {
    gl.uniform1i(renderer.meshLoc.uTexEnabled, 0);
  }

  gl.uniform3fv(renderer.meshLoc.uBaseColor, mat.baseColor);
  gl.uniform3fv(renderer.meshLoc.uCoolColor, mat.coolColor);
  gl.uniform3fv(renderer.meshLoc.uWarmColor, mat.warmColor);
  gl.uniform3fv(renderer.meshLoc.uRimColor, mat.rimColor);
  gl.uniform1f(renderer.meshLoc.uRimPower, mat.rimPower);
  gl.uniform1f(renderer.meshLoc.uRimIntensity, mat.rimIntensity);
  gl.uniform1f(renderer.meshLoc.uWRange, mat.wRange);
  gl.uniform1f(renderer.meshLoc.uOpacity, mat.opacity);
  gl.uniform1f(renderer.meshLoc.uAmbient, mat.ambient);

  gl.drawArrays(gl.TRIANGLES, 0, this.vertexCount);
  gl.depthMask(true);

  renderer.stats.triangles += this.triangleCount;
  renderer.stats.drawCalls++;
};

/**
 * Releases GPU VBO and typed array memory.
 */
FW.HyperTerrain4D.prototype.dispose = function () {
  if (this._gpuGL && this._gpuVBO) {
    this._gpuGL.deleteBuffer(this._gpuVBO);
  }
  this._gpuVBO = null;
  this._gpuGL = null;
  this._gridHeights = null;
  this._gridNormals = null;
  this._gridDeltaW = null;
  this.vertexBuffer = null;
  this.removeAllListeners();
};

// Integrate HyperTerrain4D with Renderer4D, Physics4D, CharacterController4D, and Scene4D
FW.Renderer4D.prototype.renderHyperTerrain = function (terrain, camera) {
  if (terrain && typeof terrain.render === 'function') {
    terrain.render(this, camera);
  }
};

var _BaseRenderObjectsCh12 = FW.Renderer4D.prototype.renderObjects;
FW.Renderer4D.prototype.renderObjects = function (objects, camera) {
  _BaseRenderObjectsCh12.call(this, objects, camera);
  for (var i = 0; i < objects.length; i++) {
    if (objects[i] && objects[i].isHyperTerrain4D) {
      this.renderHyperTerrain(objects[i], camera);
    }
  }
};

FW.Physics4D.prototype.setTerrain = function (terrain) {
  this.terrain = terrain || null;
  return this.terrain;
};

var _BasePhysicsStepCh12 = FW.Physics4D.prototype.step;
FW.Physics4D.prototype.step = function (entities, dt, substeps) {
  _BasePhysicsStepCh12.call(this, entities, dt, substeps);
  if (this.terrain) {
    for (var i = 0; i < entities.length; i++) {
      var ent = entities[i];
      if (ent && !ent.isHyperTerrain4D && ent.collider && !ent.collider.isStatic) {
        this.terrain.resolveEntity(ent, dt);
      }
    }
  }
};

var _BaseCharMoveCh12 = FW.CharacterController4D.prototype.move;
FW.CharacterController4D.prototype.move = function (moveDelta4, dt, worldSource) {
  _BaseCharMoveCh12.call(this, moveDelta4, dt, worldSource);
  if (worldSource && worldSource.terrain) {
    worldSource.terrain.resolveEntity(this, dt);
  } else if (worldSource && Array.isArray(worldSource.entities)) {
    for (var i = 0; i < worldSource.entities.length; i++) {
      if (worldSource.entities[i] && worldSource.entities[i].isHyperTerrain4D) {
        worldSource.entities[i].resolveEntity(this, dt);
      }
    }
  } else if (Array.isArray(worldSource)) {
    for (var j = 0; j < worldSource.length; j++) {
      if (worldSource[j] && worldSource[j].isHyperTerrain4D) {
        worldSource[j].resolveEntity(this, dt);
      }
    }
  }
};

FW.Scene4D.prototype.setTerrain = function (terrain) {
  if (this.terrain && this.terrain !== terrain) {
    this.removeObject(this.terrain);
  }
  this.terrain = terrain || null;
  if (this.terrain && this.entities.indexOf(this.terrain) === -1) {
    this.addObject(this.terrain);
  }
  return this.terrain;
};

// ============================================================================
// CORE API COMPATIBILITY BRIDGE FOR CHAPTERS 13-20 (ZERO-GC)
// ============================================================================

// 1. Vector4 helper methods
FW.Vector4.prototype.multiplyScalar = FW.Vector4.prototype.scale;
FW.Vector4.prototype.distanceToSquared = FW.Vector4.prototype.distanceToSq;
FW.Vector4.prototype.addScaledVector = function (v, s) {
  this.x += v.x * s;
  this.y += v.y * s;
  this.z += v.z * s;
  this.w += v.w * s;
  return this;
};
FW.Vector4.prototype.applyMatrix4D = function (m, out) {
  return m.transformVector4(this, out || this);
};

// 2. Transform4D & Collider4D compatibility classes
FW.Transform4D = function Transform4D() {
  this.position = new FW.Vector4(0, 0, 0, 0);
  this.rotation = new FW.Euler4D(0, 0, 0, 0, 0, 0);
  this.rotor = null;
  this.scale = 1.0;
  this.rotationMatrix = new FW.Matrix4D();
  this._scratchMat = new FW.Matrix4D();
};

FW.Transform4D.prototype._syncMatrix = function () {
  if (this.rotor) {
    this.rotor.toMatrix4D(this.rotationMatrix);
  } else {
    this.rotationMatrix.fromEuler4D(this.rotation);
  }
  return this.rotationMatrix;
};

FW.Transform4D.prototype.rotateXZ = function (angle) {
  this.rotation.xz += angle;
  return this._syncMatrix();
};

FW.Transform4D.prototype.rotateXW = function (angle) {
  this.rotation.xw += angle;
  return this._syncMatrix();
};

FW.Transform4D.prototype.rotateZW = function (angle) {
  this.rotation.zw += angle;
  return this._syncMatrix();
};

FW.Transform4D.prototype.transformPoint = function (v, out) {
  var res = out || new FW.Vector4();
  var s = typeof this.scale === 'number' ? this.scale : 1.0;
  var sx = typeof this.scale === 'object' ? this.scale.x : s;
  var sy = typeof this.scale === 'object' ? this.scale.y : s;
  var sz = typeof this.scale === 'object' ? this.scale.z : s;
  var sw = typeof this.scale === 'object' ? this.scale.w : s;
  var e = this.rotationMatrix.elements;
  var x = v.x * sx, y = v.y * sy, z = v.z * sz, w = v.w * sw;
  res.x = e[0] * x + e[4] * y + e[8] * z  + e[12] * w + this.position.x;
  res.y = e[1] * x + e[5] * y + e[9] * z  + e[13] * w + this.position.y;
  res.z = e[2] * x + e[6] * y + e[10] * z + e[14] * w + this.position.z;
  res.w = e[3] * x + e[7] * y + e[11] * z + e[15] * w + this.position.w;
  return res;
};

FW.Transform4D.prototype.inverseTransformPoint = function (v, out) {
  var res = out || new FW.Vector4();
  res.set(
    v.x - this.position.x,
    v.y - this.position.y,
    v.z - this.position.z,
    v.w - this.position.w
  );
  this.rotationMatrix.transformVector4Transposed(res, res);
  var s = typeof this.scale === 'number' ? this.scale : 1.0;
  var invS = Math.abs(s) > FW.EPSILON ? 1.0 / s : 1.0;
  res.scale(invS);
  return res;
};

FW.Transform4D.prototype.transformDirection = function (v, out) {
  return this.rotationMatrix.transformVector4(v, out || new FW.Vector4());
};

FW.Transform4D.prototype.inverseTransformDirection = function (v, out) {
  return this.rotationMatrix.transformVector4Transposed(v, out || new FW.Vector4());
};

FW.Collider4D = function Collider4D(opts) {
  var o = opts || {};
  this.type = o.type || 'hypersphere';
  this.radius = o.radius !== undefined ? o.radius : 0.5;
  this.halfExtents = o.halfExtents ? o.halfExtents.clone() : new FW.Vector4(0.5, 0.5, 0.5, 0.5);
  this.mass = o.isStatic ? 0 : (o.mass !== undefined ? o.mass : 1.0);
  this.restitution = o.restitution !== undefined ? o.restitution : 0.4;
  this.isStatic = o.isStatic !== undefined ? !!o.isStatic : (this.mass === 0);
  this.isTrigger = !!o.isTrigger;
};

// 3. Polytope4D alias & procedural wrappers (accepts both raw arrays and {vertices, tetrahedra} descriptors)
var _OrigPolytope = FW.Polytope;
FW.Polytope = function Polytope(verticesOrDesc, tetrahedra, normals4D) {
  if (verticesOrDesc && !ArrayBuffer.isView(verticesOrDesc) && verticesOrDesc.vertices) {
    var desc = verticesOrDesc;
    var vList = desc.vertices;
    var packedV;
    if (ArrayBuffer.isView(vList)) {
      packedV = vList;
    } else if (vList.length !== 0 && typeof vList[0] === 'object') {
      packedV = new Float32Array(vList.length * 4);
      for (var i = 0; i !== vList.length; i++) {
        packedV[i * 4] = vList[i].x;
        packedV[i * 4 + 1] = vList[i].y;
        packedV[i * 4 + 2] = vList[i].z;
        packedV[i * 4 + 3] = vList[i].w;
      }
    } else {
      packedV = new Float32Array(vList);
    }

    var tList = desc.tetrahedra || [];
    var IndexArr = (packedV.length / 4) > 65535 ? Uint32Array : Uint16Array;
    var packedT;
    if (ArrayBuffer.isView(tList)) {
      packedT = tList;
    } else if (tList.length !== 0 && Array.isArray(tList[0])) {
      packedT = new IndexArr(tList.length * 4);
      for (var j = 0; j !== tList.length; j++) {
        packedT[j * 4] = tList[j][0];
        packedT[j * 4 + 1] = tList[j][1];
        packedT[j * 4 + 2] = tList[j][2];
        packedT[j * 4 + 3] = tList[j][3];
      }
    } else {
      packedT = new IndexArr(tList);
    }
    _OrigPolytope.call(this, packedV, packedT, normals4D);
    if (desc.name) this.name = desc.name;
    return;
  }
  _OrigPolytope.call(this, verticesOrDesc, tetrahedra, normals4D);
};
FW.Polytope.prototype = _OrigPolytope.prototype;
Object.assign(FW.Polytope, _OrigPolytope);

FW.Polytope.create16Cell = FW.Polytope.createHexadecachoron;
FW.Polytope.createHyperBox = function (hx, hy, hz, hw) {
  var box = FW.Polytope.createTesseract(2.0);
  var v = box.vertices;
  for (var i = 0; i !== v.length; i += 4) {
    v[i] *= hx;
    v[i + 1] *= hy;
    v[i + 2] *= hz;
    v[i + 3] *= hw;
  }
  FW.Polytope.computeTetraNormalsInto(v, box.tetrahedra, box.normals4D);
  box.recomputeBoundingRadius();
  return box;
};
FW.Polytope4D = FW.Polytope;

// 4. Entity4D compatibility wrapper (supports both (polytope, material) and ({mesh, material, position, collider}) options)
var _OrigEntity4D = FW.Entity4D;
FW.Entity4D = function Entity4D(polytopeOrOpts, material) {
  if (polytopeOrOpts && !polytopeOrOpts.vertices && (polytopeOrOpts.mesh || polytopeOrOpts.polytope || polytopeOrOpts.position || polytopeOrOpts.collider)) {
    var opts = polytopeOrOpts;
    _OrigEntity4D.call(this, opts.mesh || opts.polytope || null, opts.material || material);
    if (opts.name) this.name = opts.name;
    if (opts.tag) this.tag = opts.tag;
    if (opts.position) this.position.copy(opts.position);
    if (opts.velocity) this.velocity.copy(opts.velocity);
    if (opts.collider) this.collider = opts.collider;
    if (opts.visible !== undefined) this.visible = !!opts.visible;
  } else {
    _OrigEntity4D.call(this, polytopeOrOpts, material);
  }
  this.transform = new FW.Transform4D();
  this.transform.position = this.position;
  this.transform.rotation = this.rotation;
  var self = this;
  var origGetRot = this.getRotationMatrix;
  this.getRotationMatrix = function () {
    if (self.transform && self.transform.rotor) self.rotor = self.transform.rotor;
    var m = origGetRot.call(self);
    if (self.transform) self.transform.rotationMatrix.copy(m);
    return m;
  };
};
FW.Entity4D.prototype = _OrigEntity4D.prototype;
FW.Mesh4D = FW.Entity4D;

// 5. Renderer4D.drawLine4D & renderPolytope batched debug line helper (Zero-GC)
FW.Renderer4D.prototype._initLineBatch = function () {
  if (!this._debugLineBuf) {
    this._debugLineCap = 4096;
    this._debugLineBuf = new Float32Array(this._debugLineCap * 2 * 7);
    this._debugLineVerts = 0;
  }
};

FW.Renderer4D.prototype.drawLine4D = function (pA, pB, r, g, b, a) {
  this._initLineBatch();
  if (this._debugLineVerts + 2 > this._debugLineCap * 2) {
    var nextCap = this._debugLineCap * 2;
    var nextBuf = new Float32Array(nextCap * 2 * 7);
    nextBuf.set(this._debugLineBuf);
    this._debugLineBuf = nextBuf;
    this._debugLineCap = nextCap;
  }
  var o = this._debugLineVerts * 7;
  var buf = this._debugLineBuf;
  var alpha = a !== undefined ? a : 0.85;
  buf[o] = pA.x; buf[o + 1] = pA.y; buf[o + 2] = pA.z;
  buf[o + 3] = r; buf[o + 4] = g; buf[o + 5] = b; buf[o + 6] = alpha;
  buf[o + 7] = pB.x; buf[o + 8] = pB.y; buf[o + 9] = pB.z;
  buf[o + 10] = r; buf[o + 11] = g; buf[o + 12] = b; buf[o + 13] = alpha;
  this._debugLineVerts += 2;
};

FW.Renderer4D.prototype.flushDebugLines4D = function (camera) {
  if (this._debugLineVerts && this._debugLineVerts > 0 && camera) {
    this.renderLines(this._debugLineBuf, this._debugLineVerts, camera, true);
    this._debugLineVerts = 0;
  }
};

FW.Renderer4D.prototype.renderPolytope = function (polytope, transform, material, camera) {
  if (!this._scratchPortalEnt) {
    this._scratchPortalEnt = new _OrigEntity4D(null, null);
  }
  var ent = this._scratchPortalEnt;
  ent.polytope = polytope;
  ent.material = material || this.defaultMaterial;
  ent.position.copy(transform.position);
  ent.rotation.copy(transform.rotation);
  ent.rotor = transform.rotor;
  var s = typeof transform.scale === 'number' ? transform.scale : 1.0;
  ent.scale.set(s, s, s, s);
  this._singleEntList = this._singleEntList || [ent];
  this._singleEntList[0] = ent;
  this.renderObjects(this._singleEntList, camera);
};

// 6. Base no-op hooks so Chapters 14-20 prototype chaining works cleanly
FW.Scene4D.prototype.update = FW.Scene4D.prototype.update || function () {};
FW.Scene4D.prototype.render = FW.Scene4D.prototype.render || function () {};

// ============================================================================
// 13. 4D SPRING & CONSTRAINT PHYSICS SYSTEM (FW.ConstraintSolver4D)
// ============================================================================

/**
 * 4D Rigid or Elastic Distance Joint between two `Entity4D` instances (or one entity and a fixed `Vector4` anchor).
 * Enforces exact or compliant 4D Euclidean distance `||P_B - P_A||_4 = restLength` across (X, Y, Z, W).
 * @class
 * @param {FW.Entity4D} bodyA
 * @param {FW.Entity4D|FW.Vector4} bodyB
 * @param {Object} [options]
 */
FW.DistanceJoint4D = function DistanceJoint4D(bodyA, bodyB, options) {
  var opts = options || {};
  this.bodyA = bodyA;
  this.bodyB = bodyB;
  this.localAnchorA = opts.localAnchorA ? opts.localAnchorA.clone() : new FW.Vector4(0, 0, 0, 0);
  this.localAnchorB = opts.localAnchorB ? opts.localAnchorB.clone() : new FW.Vector4(0, 0, 0, 0);

  var posA = this._getWorldAnchorA(new FW.Vector4());
  var posB = this._getWorldAnchorB(new FW.Vector4());
  this.restLength = opts.restLength !== undefined ? opts.restLength : posA.distanceTo(posB);
  this.compliance = opts.compliance !== undefined ? Math.max(0, opts.compliance) : 0.0;
  this.damping = opts.damping !== undefined ? opts.damping : 0.15;
  this.breakForce = opts.breakForce !== undefined ? opts.breakForce : Infinity;
  this.enabled = opts.enabled !== undefined ? !!opts.enabled : true;
  this.broken = false;
  this.color = opts.color || [0.35, 0.92, 1.0, 0.85];
  this.isConstraint4D = true;
};

FW.DistanceJoint4D.prototype._getWorldAnchorA = function (out) {
  if (!this.bodyA) return out.set(0, 0, 0, 0);
  if (this.bodyA.transform && this.localAnchorA.lengthSq() > 0) {
    this.bodyA.transform.transformPoint(this.localAnchorA, out);
    return out;
  }
  return out.copy(this.bodyA.position).add(this.localAnchorA);
};

FW.DistanceJoint4D.prototype._getWorldAnchorB = function (out) {
  if (!this.bodyB) return out.set(0, 0, 0, 0);
  if (this.bodyB.isVector4 || (this.bodyB.position === undefined && this.bodyB.x !== undefined)) {
    return out.copy(this.bodyB).add(this.localAnchorB);
  }
  if (this.bodyB.transform && this.localAnchorB.lengthSq() > 0) {
    this.bodyB.transform.transformPoint(this.localAnchorB, out);
    return out;
  }
  return out.copy(this.bodyB.position).add(this.localAnchorB);
};

/**
 * 4D Hooke's Law Spring Joint (`F = -k * (d - L0) - c * v_rel`) operating across all 4 dimensions.
 * @class
 * @param {FW.Entity4D} bodyA
 * @param {FW.Entity4D|FW.Vector4} bodyB
 * @param {Object} [options]
 */
FW.SpringJoint4D = function SpringJoint4D(bodyA, bodyB, options) {
  var opts = options || {};
  this.bodyA = bodyA;
  this.bodyB = bodyB;
  this.localAnchorA = opts.localAnchorA ? opts.localAnchorA.clone() : new FW.Vector4(0, 0, 0, 0);
  this.localAnchorB = opts.localAnchorB ? opts.localAnchorB.clone() : new FW.Vector4(0, 0, 0, 0);

  var posA = this._getWorldAnchorA(new FW.Vector4());
  var posB = this._getWorldAnchorB(new FW.Vector4());
  this.restLength = opts.restLength !== undefined ? opts.restLength : posA.distanceTo(posB);
  this.stiffness = opts.stiffness !== undefined ? opts.stiffness : 32.0;
  this.damping = opts.damping !== undefined ? opts.damping : 2.8;
  this.maxForce = opts.maxForce !== undefined ? opts.maxForce : 2000.0;
  this.breakForce = opts.breakForce !== undefined ? opts.breakForce : Infinity;
  this.enabled = opts.enabled !== undefined ? !!opts.enabled : true;
  this.broken = false;
  this.color = opts.color || [1.0, 0.65, 0.25, 0.85];
  this.isSpring4D = true;
};

FW.SpringJoint4D.prototype._getWorldAnchorA = FW.DistanceJoint4D.prototype._getWorldAnchorA;
FW.SpringJoint4D.prototype._getWorldAnchorB = FW.DistanceJoint4D.prototype._getWorldAnchorB;

/**
 * 4D Hyperplane Anchor Constraint that tethers an `Entity4D` to a target `W` hyperplane (`w = targetW`)
 * or an arbitrary 4D hyperplane `dot(normal4D, P) = offset`, allowing free movement along tangent axes.
 * @class
 * @param {FW.Entity4D} body
 * @param {Object} [options]
 */
FW.HyperPlaneAnchor4D = function HyperPlaneAnchor4D(body, options) {
  var opts = options || {};
  this.body = body;
  this.normal = opts.normal ? opts.normal.clone().normalize() : new FW.Vector4(0, 0, 0, 1);
  this.offset = opts.offset !== undefined
    ? opts.offset
    : (body && body.position ? this.normal.dot(body.position) : 0.0);
  this.stiffness = opts.stiffness !== undefined ? opts.stiffness : 45.0;
  this.damping = opts.damping !== undefined ? opts.damping : 6.0;
  this.hardLock = opts.hardLock !== undefined ? !!opts.hardLock : false;
  this.enabled = opts.enabled !== undefined ? !!opts.enabled : true;
  this.color = opts.color || [0.75, 0.45, 1.0, 0.8];
  this.isHyperPlaneAnchor4D = true;
};

/**
 * Zero-GC 4D Constraint and Spring Solver integrated with `FW.Physics4D`.
 * @class
 * @param {Object} [options]
 */
FW.ConstraintSolver4D = function ConstraintSolver4D(options) {
  var opts = options || {};
  this.constraints = [];
  this.iterations = opts.iterations !== undefined ? Math.max(1, opts.iterations | 0) : 6;
  this.baumgarte = opts.baumgarte !== undefined ? opts.baumgarte : 0.35;

  // Pre-allocated Zero-GC scratch vectors
  this._pA = new FW.Vector4();
  this._pB = new FW.Vector4();
  this._delta = new FW.Vector4();
  this._dir = new FW.Vector4();
  this._relVel = new FW.Vector4();
  this._force = new FW.Vector4();
  this._lineA = new FW.Vector4();
  this._lineB = new FW.Vector4();
};

FW.EventEmitter.mixin(FW.ConstraintSolver4D);

FW.ConstraintSolver4D.prototype.add = function (constraint) {
  if (constraint && this.constraints.indexOf(constraint) === -1) {
    this.constraints.push(constraint);
  }
  return constraint;
};

FW.ConstraintSolver4D.prototype.remove = function (constraint) {
  var idx = this.constraints.indexOf(constraint);
  if (idx !== -1) this.constraints.splice(idx, 1);
};

FW.ConstraintSolver4D.prototype.clear = function () {
  this.constraints.length = 0;
};

FW.ConstraintSolver4D.prototype._getInvMass = function (body) {
  if (!body || !body.position) return 0.0;
  if (body.collider && body.collider.isStatic) return 0.0;
  if (body.isStatic) return 0.0;
  var m = body.mass !== undefined ? body.mass : 1.0;
  return m > 1e-6 ? (1.0 / m) : 0.0;
};

/**
 * Applies continuous 4D spring forces and hyperplane restoring forces prior to velocity integration (Zero-GC).
 * @param {number} dt
 */
FW.ConstraintSolver4D.prototype.applyForces = function (dt) {
  if (dt <= 0 || this.constraints.length === 0) return;

  for (var i = 0; i < this.constraints.length; i++) {
    var c = this.constraints[i];
    if (!c || !c.enabled || c.broken) continue;

    if (c.isSpring4D) {
      var invA = this._getInvMass(c.bodyA);
      var invB = this._getInvMass(c.bodyB);
      if (invA + invB <= 0) continue;

      c._getWorldAnchorA(this._pA);
      c._getWorldAnchorB(this._pB);
      this._delta.copy(this._pB).sub(this._pA);

      var dist = this._delta.length();
      if (dist < 1e-6) continue;

      var invDist = 1.0 / dist;
      this._dir.copy(this._delta).multiplyScalar(invDist);

      var vAx = c.bodyA && c.bodyA.velocity ? c.bodyA.velocity.x : 0;
      var vAy = c.bodyA && c.bodyA.velocity ? c.bodyA.velocity.y : 0;
      var vAz = c.bodyA && c.bodyA.velocity ? c.bodyA.velocity.z : 0;
      var vAw = c.bodyA && c.bodyA.velocity ? c.bodyA.velocity.w : 0;

      var vBx = c.bodyB && c.bodyB.velocity ? c.bodyB.velocity.x : 0;
      var vBy = c.bodyB && c.bodyB.velocity ? c.bodyB.velocity.y : 0;
      var vBz = c.bodyB && c.bodyB.velocity ? c.bodyB.velocity.z : 0;
      var vBw = c.bodyB && c.bodyB.velocity ? c.bodyB.velocity.w : 0;

      this._relVel.set(vBx - vAx, vBy - vAy, vBz - vAz, vBw - vAw);
      var relSpeedAlong = this._relVel.dot(this._dir);
      var displacement = dist - c.restLength;
      var forceMag = c.stiffness * displacement + c.damping * relSpeedAlong;

      if (Math.abs(forceMag) > c.breakForce) {
        c.broken = true;
        this.emit('jointBreak', c, Math.abs(forceMag));
        continue;
      }

      if (forceMag > c.maxForce) forceMag = c.maxForce;
      else if (forceMag < -c.maxForce) forceMag = -c.maxForce;

      this._force.copy(this._dir).multiplyScalar(forceMag);

      if (invA > 0 && c.bodyA.velocity) {
        c.bodyA.velocity.addScaledVector(this._force, invA * dt);
      }
      if (invB > 0 && c.bodyB.velocity) {
        c.bodyB.velocity.addScaledVector(this._force, -invB * dt);
      }
    } else if (c.isHyperPlaneAnchor4D && !c.hardLock) {
      var b = c.body;
      var invM = this._getInvMass(b);
      if (invM <= 0 || !b.velocity) continue;

      var signedDist = c.normal.dot(b.position) - c.offset;
      var vn = c.normal.dot(b.velocity);
      var accel = -c.stiffness * signedDist - c.damping * vn;
      b.velocity.addScaledVector(c.normal, accel * dt);
    }
  }
};

/**
 * Iteratively solves 4D positional and velocity constraints across (X, Y, Z, W) (Zero-GC).
 * @param {number} dt
 */
FW.ConstraintSolver4D.prototype.solveConstraints = function (dt) {
  if (dt <= 0 || this.constraints.length === 0) return;
  var invDt = 1.0 / dt;

  for (var iter = 0; iter < this.iterations; iter++) {
    for (var i = 0; i < this.constraints.length; i++) {
      var c = this.constraints[i];
      if (!c || !c.enabled || c.broken) continue;

      if (c.isConstraint4D) {
        var invA = this._getInvMass(c.bodyA);
        var invB = this._getInvMass(c.bodyB);
        var wSum = invA + invB;
        if (wSum <= 0) continue;

        c._getWorldAnchorA(this._pA);
        c._getWorldAnchorB(this._pB);
        this._delta.copy(this._pB).sub(this._pA);

        var dist = this._delta.length();
        if (dist < 1e-6) continue;

        this._dir.copy(this._delta).multiplyScalar(1.0 / dist);
        var error = dist - c.restLength;

        var alpha = c.compliance * invDt * invDt;
        var corrMag = error / (wSum + alpha);
        var estForce = Math.abs(corrMag) * invDt * invDt;
        if (estForce > c.breakForce) {
          c.broken = true;
          this.emit('jointBreak', c, estForce);
          continue;
        }

        // Positional projection in 4D
        if (invA > 0) {
          c.bodyA.position.addScaledVector(this._dir, corrMag * invA * this.baumgarte);
        }
        if (invB > 0) {
          c.bodyB.position.addScaledVector(this._dir, -corrMag * invB * this.baumgarte);
        }

        // Velocity projection along 4D constraint axis
        var vAx = c.bodyA && c.bodyA.velocity ? c.bodyA.velocity.x : 0;
        var vAy = c.bodyA && c.bodyA.velocity ? c.bodyA.velocity.y : 0;
        var vAz = c.bodyA && c.bodyA.velocity ? c.bodyA.velocity.z : 0;
        var vAw = c.bodyA && c.bodyA.velocity ? c.bodyA.velocity.w : 0;

        var vBx = c.bodyB && c.bodyB.velocity ? c.bodyB.velocity.x : 0;
        var vBy = c.bodyB && c.bodyB.velocity ? c.bodyB.velocity.y : 0;
        var vBz = c.bodyB && c.bodyB.velocity ? c.bodyB.velocity.z : 0;
        var vBw = c.bodyB && c.bodyB.velocity ? c.bodyB.velocity.w : 0;

        this._relVel.set(vBx - vAx, vBy - vAy, vBz - vAz, vBw - vAw);
        var relVn = this._relVel.dot(this._dir);
        var velImpulse = (relVn * (1.0 - c.damping * 0.1)) / (wSum + alpha);

        if (invA > 0 && c.bodyA.velocity) {
          c.bodyA.velocity.addScaledVector(this._dir, velImpulse * invA);
        }
        if (invB > 0 && c.bodyB.velocity) {
          c.bodyB.velocity.addScaledVector(this._dir, -velImpulse * invB);
        }
      } else if (c.isHyperPlaneAnchor4D && c.hardLock) {
        var b = c.body;
        if (!b || this._getInvMass(b) <= 0) continue;
        var signedDist = c.normal.dot(b.position) - c.offset;
        b.position.addScaledVector(c.normal, -signedDist);
        if (b.velocity) {
          var vn = c.normal.dot(b.velocity);
          b.velocity.addScaledVector(c.normal, -vn);
        }
      }
    }
  }
};

/**
 * Renders active 4D springs and distance joints as 4D wireframe lines via `Renderer4D` (Zero-GC).
 * @param {FW.Renderer4D} renderer
 * @param {FW.Camera4D} camera
 */
FW.ConstraintSolver4D.prototype.renderDebug = function (renderer, camera) {
  if (!renderer || this.constraints.length === 0) return;
  for (var i = 0; i < this.constraints.length; i++) {
    var c = this.constraints[i];
    if (!c || !c.enabled || c.broken) continue;
    if (c.isConstraint4D || c.isSpring4D) {
      c._getWorldAnchorA(this._lineA);
      c._getWorldAnchorB(this._lineB);
      var col = c.color || [0.4, 0.9, 1.0, 0.8];
      renderer.drawLine4D(this._lineA, this._lineB, col[0], col[1], col[2], col[3]);
    }
  }
};

// Integrate ConstraintSolver4D directly into Physics4D and Scene4D
FW.Physics4D.prototype.enableConstraints = function (options) {
  if (!this.constraintSolver) {
    this.constraintSolver = new FW.ConstraintSolver4D(options);
  }
  return this.constraintSolver;
};

FW.Physics4D.prototype.addConstraint = function (constraint) {
  return this.enableConstraints().add(constraint);
};

FW.Physics4D.prototype.removeConstraint = function (constraint) {
  if (this.constraintSolver) this.constraintSolver.remove(constraint);
};

var _BasePhysicsStepCh13 = FW.Physics4D.prototype.step;
FW.Physics4D.prototype.step = function (entities, dt, substeps) {
  if (this.constraintSolver && this.constraintSolver.constraints.length > 0) {
    this.constraintSolver.applyForces(dt);
  }
  _BasePhysicsStepCh13.call(this, entities, dt, substeps);
  if (this.constraintSolver && this.constraintSolver.constraints.length > 0) {
    this.constraintSolver.solveConstraints(dt);
  }
};


// ============================================================================
// 14. 4D DIMENSIONAL PORTALS & WORMHOLE TELEPORTATION (FW.Portal4D)
// ============================================================================

/**
 * 4D Dimensional Portal (`FW.Portal4D`) capable of non-Euclidean spatial/W-axis teleportation,
 * 4D orientation transfer, velocity re-projection, and dimensional axis permutation (e.g. Z <-> W).
 * @class
 * @param {Object} [options]
 */
FW.Portal4D = function Portal4D(options) {
  var opts = options || {};
  this.name = opts.name || 'Portal4D';
  this.position = opts.position ? opts.position.clone() : new FW.Vector4(0, 0, 0, 0);
  this.radius = opts.radius !== undefined ? opts.radius : 1.35;
  this.wThickness = opts.wThickness !== undefined ? opts.wThickness : 1.1;
  this.transform = opts.transform || new FW.Transform4D();
  this.transform.position.copy(this.position);

  this.linkedPortal = opts.linkedPortal || null;
  this.bidirectional = opts.bidirectional !== undefined ? !!opts.bidirectional : true;
  this.active = opts.active !== undefined ? !!opts.active : true;
  this.exitOffset = opts.exitOffset !== undefined ? opts.exitOffset : 0.35;
  this.preserveMomentum = opts.preserveMomentum !== undefined ? !!opts.preserveMomentum : true;
  this.velocityBoost = opts.velocityBoost !== undefined ? opts.velocityBoost : 1.0;
  this.cooldownDuration = opts.cooldownDuration !== undefined ? opts.cooldownDuration : 0.45;
  // Optional 4x4 orthogonal matrix mapping entry local 4D vectors to exit local 4D vectors
  this.dimensionalMap = opts.dimensionalMap || null;

  this.color = opts.color || [0.22, 0.85, 1.0];
  this.accentColor = opts.accentColor || [0.95, 0.35, 0.88];
  this.spinSpeed = opts.spinSpeed !== undefined ? opts.spinSpeed : 1.4;
  this._phase = 0.0;
  this.isPortal4D = true;

  // Visual ring mesh (4D hyper-torus / tesseract ring slice)
  this.mesh = opts.mesh || FW.Polytope4D.createTesseract(this.radius * 0.85);
  this.material = opts.material || new FW.Material4D({
    baseColor: this.color,
    coolColor: [0.15, 0.45, 1.0],
    warmColor: this.accentColor,
    rimColor: [0.85, 0.98, 1.0],
    rimPower: 1.8,
    rimIntensity: 1.35,
    wRange: this.wThickness * 1.5,
    opacity: 0.72,
    ambient: 0.55,
    emissiveIntensity: 0.42
  });

  // Zero-GC scratch variables
  this._relPos = new FW.Vector4();
  this._localPos = new FW.Vector4();
  this._mappedPos = new FW.Vector4();
  this._localVel = new FW.Vector4();
  this._mappedVel = new FW.Vector4();
  this._exitNormal = new FW.Vector4();
  this._ringA = new FW.Vector4();
  this._ringB = new FW.Vector4();
};

FW.EventEmitter.mixin(FW.Portal4D);

/**
 * Links two `FW.Portal4D` instances together as paired dimensional endpoints.
 * @param {FW.Portal4D} otherPortal
 * @param {boolean} [bidirectional=true]
 * @returns {FW.Portal4D}
 */
FW.Portal4D.prototype.linkTo = function (otherPortal, bidirectional) {
  this.linkedPortal = otherPortal || null;
  var bi = bidirectional !== undefined ? !!bidirectional : this.bidirectional;
  this.bidirectional = bi;
  if (otherPortal && bi && otherPortal.linkedPortal !== this) {
    otherPortal.linkedPortal = this;
  }
  return this;
};

/**
 * Updates portal visual rotation across XW and ZW planes (Zero-GC).
 * @param {number} dt
 */
FW.Portal4D.prototype.update = function (dt) {
  if (!this.active) return;
  this._phase += dt * this.spinSpeed;
  this.transform.position.copy(this.position);
  this.transform.rotateXW(dt * this.spinSpeed * 0.65);
  this.transform.rotateZW(dt * this.spinSpeed * 0.45);
};

/**
 * Checks if `entity` (or `CharacterController4D` / `Camera4D`) is within the 4D portal aperture
 * and teleports it to `linkedPortal` with full 4D coordinate and velocity transformation (Zero-GC).
 * @param {FW.Entity4D|FW.CharacterController4D} target
 * @param {FW.Camera4D} [followCamera] Optional camera to synchronize W-slice when player warps
 * @returns {boolean} True if teleported
 */
FW.Portal4D.prototype.tryTeleport = function (target, followCamera) {
  if (!this.active || !this.linkedPortal || !this.linkedPortal.active || !target) return false;

  var isController = !!(target.entity && target.move && target.height !== undefined);
  var ent = isController ? target.entity : target;
  if (!ent || !ent.position) return false;

  if (ent._portalCooldown && ent._portalCooldown > 0) return false;

  var dest = this.linkedPortal;
  this.transform.position.copy(this.position);
  dest.transform.position.copy(dest.position);

  // Check 4D aperture proximity: 3D radial distance + W-axis thickness
  this._relPos.copy(ent.position).sub(this.position);
  var dw = Math.abs(this._relPos.w);
  if (dw > this.wThickness) return false;

  var dist3Sq = this._relPos.x * this._relPos.x +
                this._relPos.y * this._relPos.y +
                this._relPos.z * this._relPos.z;
  if (dist3Sq > this.radius * this.radius) return false;

  // 1) Transform position into entry portal local 4D space
  this.transform.inverseTransformPoint(ent.position, this._localPos);
  if (this.dimensionalMap) {
    this._localPos.applyMatrix4D(this.dimensionalMap, this._mappedPos);
  } else {
    this._mappedPos.copy(this._localPos);
  }

  // Flip forward Z/W normal so entity exits outward from destination portal
  this._mappedPos.z = -this._mappedPos.z;
  dest.transform.transformPoint(this._mappedPos, ent.position);

  // Push slightly outward along destination portal normal to prevent immediate re-trigger
  this._exitNormal.set(0, 0, 1, 0).applyMatrix4D(dest.transform.rotationMatrix);
  ent.position.addScaledVector(this._exitNormal, dest.exitOffset);

  // 2) Transform 4D velocity vector through portal frame
  var vel = isController ? target.velocity : ent.velocity;
  if (vel && this.preserveMomentum) {
    this.transform.inverseTransformDirection(vel, this._localVel);
    if (this.dimensionalMap) {
      this._localVel.applyMatrix4D(this.dimensionalMap, this._mappedVel);
    } else {
      this._mappedVel.copy(this._localVel);
    }
    this._mappedVel.z = -this._mappedVel.z;
    dest.transform.transformDirection(this._mappedVel, vel);
    vel.multiplyScalar(this.velocityBoost);
    if (isController && ent.velocity) {
      ent.velocity.copy(vel);
    }
  }

  // 3) Sync camera W-coordinate if attached to the warped entity
  if (followCamera && followCamera.position) {
    followCamera.position.w = ent.position.w;
    if (followCamera.target) {
      followCamera.target.w = ent.position.w;
    }
  }

  ent._portalCooldown = Math.max(this.cooldownDuration, dest.cooldownDuration);
  this.emit('teleport', ent, this, dest);
  dest.emit('receive', ent, this, dest);
  return true;
};

/**
 * Renders the 4D portal aperture slice and harmonic dimensional rings via `Renderer4D` (Zero-GC).
 * @param {FW.Renderer4D} renderer
 * @param {FW.Camera4D} camera
 */
FW.Portal4D.prototype.render = function (renderer, camera) {
  if (!renderer || !this.active) return;

  // Render translucent hyper-mesh slice
  if (this.mesh && this.material) {
    renderer.renderPolytope(this.mesh, this.transform, this.material, camera);
  }

  // Render glowing 4D wireframe vortex rings in X-Y and Z-W planes
  var segments = 24;
  var step = (Math.PI * 2) / segments;
  var rOuter = this.radius;
  var rInner = this.radius * 0.68;

  for (var i = 0; i < segments; i++) {
    var a0 = i * step + this._phase;
    var a1 = (i + 1) * step + this._phase;

    // Spatial aperture ring (X-Y)
    this._ringA.set(Math.cos(a0) * rOuter, Math.sin(a0) * rOuter, 0, 0);
    this._ringB.set(Math.cos(a1) * rOuter, Math.sin(a1) * rOuter, 0, 0);
    this.transform.transformPoint(this._ringA, this._ringA);
    this.transform.transformPoint(this._ringB, this._ringB);
    renderer.drawLine4D(
      this._ringA, this._ringB,
      this.color[0], this.color[1], this.color[2], 0.92
    );

    // 4D W-harmonic ring (X-W) showing dimensional depth
    this._ringA.set(Math.cos(-a0) * rInner, 0, 0, Math.sin(-a0) * this.wThickness * 0.75);
    this._ringB.set(Math.cos(-a1) * rInner, 0, 0, Math.sin(-a1) * this.wThickness * 0.75);
    this.transform.transformPoint(this._ringA, this._ringA);
    this.transform.transformPoint(this._ringB, this._ringB);
    renderer.drawLine4D(
      this._ringA, this._ringB,
      this.accentColor[0], this.accentColor[1], this.accentColor[2], 0.85
    );
  }
};

/**
 * Manager for pairs and networks of `FW.Portal4D` instances inside a `Scene4D` (Zero-GC).
 * @class
 */
FW.PortalSystem4D = function PortalSystem4D() {
  this.portals = [];
  this.followCamera = null;
};

FW.EventEmitter.mixin(FW.PortalSystem4D);

FW.PortalSystem4D.prototype.addPortal = function (portal) {
  if (portal && this.portals.indexOf(portal) === -1) {
    this.portals.push(portal);
  }
  return portal;
};

FW.PortalSystem4D.prototype.createPair = function (optionsA, optionsB, bidirectional) {
  var pA = new FW.Portal4D(optionsA);
  var pB = new FW.Portal4D(optionsB);
  pA.linkTo(pB, bidirectional !== undefined ? bidirectional : true);
  this.addPortal(pA);
  this.addPortal(pB);
  return [pA, pB];
};

FW.PortalSystem4D.prototype.removePortal = function (portal) {
  var idx = this.portals.indexOf(portal);
  if (idx !== -1) this.portals.splice(idx, 1);
};

/**
 * Steps portal animations, decrements entity teleport cooldowns, and tests entity/player crossings (Zero-GC).
 * @param {Array<FW.Entity4D>} entities
 * @param {number} dt
 * @param {FW.CharacterController4D} [playerController]
 */
FW.PortalSystem4D.prototype.update = function (entities, dt, playerController) {
  var i, j, ent;

  if (entities) {
    for (i = 0; i < entities.length; i++) {
      ent = entities[i];
      if (ent && ent._portalCooldown && ent._portalCooldown > 0) {
        ent._portalCooldown = Math.max(0, ent._portalCooldown - dt);
      }
    }
  }
  if (playerController && playerController.entity && playerController.entity._portalCooldown > 0) {
    playerController.entity._portalCooldown = Math.max(0, playerController.entity._portalCooldown - dt);
  }

  for (i = 0; i < this.portals.length; i++) {
    var p = this.portals[i];
    if (!p || !p.active) continue;
    p.update(dt);

    if (playerController) {
      if (p.tryTeleport(playerController, this.followCamera)) {
        this.emit('portalWarp', playerController.entity, p, p.linkedPortal);
      }
    }

    if (entities) {
      for (j = 0; j < entities.length; j++) {
        ent = entities[j];
        if (!ent || ent.isPortal4D || ent.isHyperTerrain4D) continue;
        if (playerController && ent === playerController.entity) continue;
        if (p.tryTeleport(ent, null)) {
          this.emit('portalWarp', ent, p, p.linkedPortal);
        }
      }
    }
  }
};

FW.PortalSystem4D.prototype.render = function (renderer, camera) {
  for (var i = 0; i < this.portals.length; i++) {
    if (this.portals[i] && this.portals[i].active) {
      this.portals[i].render(renderer, camera);
    }
  }
};

// Integrate PortalSystem4D & ConstraintSolver4D debug rendering into Scene4D
FW.Scene4D.prototype.enablePortals = function (followCamera) {
  if (!this.portalSystem) {
    this.portalSystem = new FW.PortalSystem4D();
  }
  if (followCamera) {
    this.portalSystem.followCamera = followCamera;
  }
  return this.portalSystem;
};

var _BaseSceneUpdateCh14 = FW.Scene4D.prototype.update;
FW.Scene4D.prototype.update = function (dt) {
  _BaseSceneUpdateCh14.call(this, dt);
  if (this.portalSystem) {
    if (!this.portalSystem.followCamera && this.activeCamera) {
      this.portalSystem.followCamera = this.activeCamera;
    }
    this.portalSystem.update(this.entities, dt, this.playerController || null);
  }
};

var _BaseSceneRenderCh14 = FW.Scene4D.prototype.render;
FW.Scene4D.prototype.render = function (renderer, camera) {
  _BaseSceneRenderCh14.call(this, renderer, camera);
  var cam = camera || this.activeCamera;
  if (this.portalSystem && cam) {
    this.portalSystem.render(renderer, cam);
  }
  if (this.physics && this.physics.constraintSolver && cam) {
    this.physics.constraintSolver.renderDebug(renderer, cam);
  }
};

// ============================================================================
// 15. 4D SPATIAL INVERSE KINEMATICS SYSTEM (FW.IKSolver4D)
// ============================================================================

/**
 * 4D Multi-Joint Inverse Kinematics Chain operating across (X, Y, Z, W) using
 * Zero-GC 4D FABRIK (Forward And Backward Reaching Inverse Kinematics) and
 * 4D Pole Vector guidance.
 * @class
 * @param {Object} [options]
 */
FW.IKChain4D = function IKChain4D(options) {
  var opts = options || {};
  this.name = opts.name || 'IKChain4D';
  this.rootPosition = opts.rootPosition ? opts.rootPosition.clone() : new FW.Vector4(0, 0, 0, 0);
  this.targetPosition = opts.targetPosition ? opts.targetPosition.clone() : new FW.Vector4(1, 0, 0, 0);
  this.polePosition = opts.polePosition ? opts.polePosition.clone() : null;
  this.poleWeight = opts.poleWeight !== undefined ? opts.poleWeight : 0.35;

  // Bone lengths array or uniform count/length
  var lengths = opts.lengths;
  if (!Array.isArray(lengths) || lengths.length === 0) {
    var count = Math.max(1, (opts.boneCount !== undefined ? opts.boneCount : 4) | 0);
    var defaultLen = opts.boneLength !== undefined ? opts.boneLength : 0.65;
    lengths = new Array(count);
    for (var i = 0; i < count; i++) lengths[i] = defaultLen;
  }

  this.boneCount = lengths.length;
  this.lengths = new Float32Array(this.boneCount);
  this.totalLength = 0.0;
  for (var b = 0; b < this.boneCount; b++) {
    this.lengths[b] = Math.max(1e-4, lengths[b]);
    this.totalLength += this.lengths[b];
  }

  this.jointCount = this.boneCount + 1;
  this.joints = new Array(this.jointCount);
  var dir = opts.initialDirection ? opts.initialDirection.clone().normalize() : new FW.Vector4(0, 1, 0, 0);
  var cursor = this.rootPosition.clone();
  this.joints[0] = cursor.clone();
  for (var j = 0; j < this.boneCount; j++) {
    cursor.addScaledVector(dir, this.lengths[j]);
    this.joints[j + 1] = cursor.clone();
  }

  this.iterations = opts.iterations !== undefined ? Math.max(1, opts.iterations | 0) : 8;
  this.tolerance = opts.tolerance !== undefined ? opts.tolerance : 1e-3;
  this.stiffness = opts.stiffness !== undefined ? opts.stiffness : 1.0;
  this.enabled = opts.enabled !== undefined ? !!opts.enabled : true;

  // Optional bound entities or transforms per bone segment
  this.boneEntities = opts.boneEntities || null;
  this.color = opts.color || [0.35, 1.0, 0.78, 0.92];
  this.jointColor = opts.jointColor || [1.0, 0.85, 0.25, 0.95];

  // Zero-GC scratch vectors
  this._dir = new FW.Vector4();
  this._mid = new FW.Vector4();
  this._axis = new FW.Vector4();
  this._toPole = new FW.Vector4();
  this._toJoint = new FW.Vector4();
  this._proj = new FW.Vector4();
};

FW.EventEmitter.mixin(FW.IKChain4D);

/**
 * Solves the 4D joint positions toward `targetPosition` while anchoring `joints[0]`
 * at `rootPosition` (Zero-GC).
 * @param {FW.Vector4} [overrideTarget]
 * @param {FW.Vector4} [overrideRoot]
 * @returns {number} Final end-effector distance error in 4D Euclidean units
 */
FW.IKChain4D.prototype.solve = function (overrideTarget, overrideRoot) {
  if (!this.enabled) return 0.0;
  if (overrideRoot) this.rootPosition.copy(overrideRoot);
  if (overrideTarget) this.targetPosition.copy(overrideTarget);

  var n = this.jointCount;
  var joints = this.joints;
  var lengths = this.lengths;

  joints[0].copy(this.rootPosition);
  this._dir.copy(this.targetPosition).sub(this.rootPosition);
  var distToTarget = this._dir.length();

  // Case 1: Target is beyond full 4D reach -> stretch straight along 4D vector
  if (distToTarget >= this.totalLength - 1e-5) {
    if (distToTarget > 1e-6) {
      this._dir.multiplyScalar(1.0 / distToTarget);
    } else {
      this._dir.set(0, 1, 0, 0);
    }
    for (var s = 0; s < this.boneCount; s++) {
      joints[s + 1].copy(joints[s]).addScaledVector(this._dir, lengths[s]);
    }
    this._syncBoneEntities();
    return Math.max(0.0, distToTarget - this.totalLength);
  }

  // Optional 4D Pole Vector bias before FABRIK iterations to bend intermediate joints cleanly in 4D
  if (this.polePosition && n >= 3 && this.poleWeight > 0) {
    this._applyPoleBias();
  }

  var tolSq = this.tolerance * this.tolerance;
  var endIdx = n - 1;

  for (var iter = 0; iter < this.iterations; iter++) {
    var errSq = joints[endIdx].distanceToSquared(this.targetPosition);
    if (errSq <= tolSq) break;

    // Backward pass: snap end-effector to 4D target and pull joints toward target
    joints[endIdx].copy(this.targetPosition);
    for (var b = endIdx - 1; b >= 0; b--) {
      this._dir.copy(joints[b]).sub(joints[b + 1]);
      var d = this._dir.length();
      if (d > 1e-6) {
        this._dir.multiplyScalar(lengths[b] / d);
      } else {
        this._dir.set(0, lengths[b], 0, 0);
      }
      joints[b].copy(joints[b + 1]).add(this._dir);
    }

    // Forward pass: re-anchor root and push joints outward maintaining exact 4D bone lengths
    joints[0].copy(this.rootPosition);
    for (var f = 0; f < this.boneCount; f++) {
      this._dir.copy(joints[f + 1]).sub(joints[f]);
      var d2 = this._dir.length();
      if (d2 > 1e-6) {
        this._dir.multiplyScalar(lengths[f] / d2);
      } else {
        this._dir.set(0, lengths[f], 0, 0);
      }
      joints[f + 1].copy(joints[f]).add(this._dir);
    }
  }

  this._syncBoneEntities();
  return joints[endIdx].distanceTo(this.targetPosition);
};

FW.IKChain4D.prototype._applyPoleBias = function () {
  var root = this.joints[0];
  var tip = this.targetPosition;
  this._axis.copy(tip).sub(root);
  var axisLenSq = this._axis.lengthSq();
  if (axisLenSq < 1e-6) return;

  var invAxisLenSq = 1.0 / axisLenSq;
  this._toPole.copy(this.polePosition).sub(root);
  var tPole = this._toPole.dot(this._axis) * invAxisLenSq;
  this._proj.copy(root).addScaledVector(this._axis, tPole);
  this._toPole.copy(this.polePosition).sub(this._proj);
  var poleDist = this._toPole.length();
  if (poleDist < 1e-6) return;
  this._toPole.multiplyScalar(1.0 / poleDist);

  for (var i = 1; i < this.jointCount - 1; i++) {
    this._toJoint.copy(this.joints[i]).sub(root);
    var t = this._toJoint.dot(this._axis) * invAxisLenSq;
    this._proj.copy(root).addScaledVector(this._axis, t);
    this._toJoint.copy(this.joints[i]).sub(this._proj);
    var r = this._toJoint.length();
    if (r > 1e-5) {
      this.joints[i].lerp(
        this._mid.copy(this._proj).addScaledVector(this._toPole, r),
        this.poleWeight
      );
    }
  }
};

FW.IKChain4D.prototype._syncBoneEntities = function () {
  if (!this.boneEntities) return;
  var count = Math.min(this.boneCount, this.boneEntities.length);
  for (var i = 0; i < count; i++) {
    var ent = this.boneEntities[i];
    if (!ent || !ent.position) continue;
    // Place bone entity at segment midpoint in 4D
    ent.position.copy(this.joints[i]).add(this.joints[i + 1]).multiplyScalar(0.5);
  }
};

/**
 * Renders the 4D IK chain bones and joint nodes via `Renderer4D` (Zero-GC).
 * @param {FW.Renderer4D} renderer
 */
FW.IKChain4D.prototype.renderDebug = function (renderer) {
  if (!renderer || !this.enabled) return;
  var c = this.color;
  for (var i = 0; i < this.boneCount; i++) {
    renderer.drawLine4D(this.joints[i], this.joints[i + 1], c[0], c[1], c[2], c[3]);
  }
};

/**
 * Manager for multiple `FW.IKChain4D` rigs inside a `Scene4D` (Zero-GC).
 * @class
 */
FW.IKSolver4D = function IKSolver4D() {
  this.chains = [];
};

FW.IKSolver4D.prototype.addChain = function (chain) {
  if (chain && this.chains.indexOf(chain) === -1) {
    this.chains.push(chain);
  }
  return chain;
};

FW.IKSolver4D.prototype.removeChain = function (chain) {
  var idx = this.chains.indexOf(chain);
  if (idx !== -1) this.chains.splice(idx, 1);
};

FW.IKSolver4D.prototype.update = function () {
  for (var i = 0; i < this.chains.length; i++) {
    if (this.chains[i] && this.chains[i].enabled) {
      this.chains[i].solve();
    }
  }
};

FW.IKSolver4D.prototype.renderDebug = function (renderer) {
  for (var i = 0; i < this.chains.length; i++) {
    if (this.chains[i] && this.chains[i].enabled) {
      this.chains[i].renderDebug(renderer);
    }
  }
};


// ============================================================================
// 16. 4D AUDIO DOPPLER & HYPERSPACE REVERB ENGINE (FW.HyperspaceAudio4D)
// ============================================================================

/**
 * Spatial 4D Audio Emitter supporting 4D Euclidean distance attenuation,
 * W-hyperplane low-pass filtering, and true 4D relativistic Doppler pitch shift.
 * @class
 * @param {FW.HyperspaceAudio4D} engine
 * @param {Object} [options]
 */
FW.AudioSource4D = function AudioSource4D(engine, options) {
  var opts = options || {};
  this.engine = engine;
  this.position = opts.position ? opts.position.clone() : new FW.Vector4(0, 0, 0, 0);
  this.velocity = opts.velocity ? opts.velocity.clone() : new FW.Vector4(0, 0, 0, 0);
  this.entity = opts.entity || null;

  this.baseFrequency = opts.baseFrequency !== undefined ? opts.baseFrequency : 220.0;
  this.waveform = opts.waveform || 'sawtooth';
  this.gain = opts.gain !== undefined ? opts.gain : 0.25;
  this.refDistance = opts.refDistance !== undefined ? opts.refDistance : 1.5;
  this.maxDistance = opts.maxDistance !== undefined ? opts.maxDistance : 28.0;
  this.wCutoffRange = opts.wCutoffRange !== undefined ? opts.wCutoffRange : 4.5;
  this.dopplerFactor = opts.dopplerFactor !== undefined ? opts.dopplerFactor : 1.0;
  this.reverbSend = opts.reverbSend !== undefined ? opts.reverbSend : 0.45;
  this.playing = false;

  this._osc = null;
  this._filter = null;
  this._dryGain = null;
  this._wetGain = null;
  this._panner = null;
  this._rel = new FW.Vector4();
  this._relVel = new FW.Vector4();
};

/**
 * Starts continuous procedural 4D emitter synthesis (requires unlocked AudioContext).
 * @returns {FW.AudioSource4D}
 */
FW.AudioSource4D.prototype.start = function () {
  var ctx = this.engine && this.engine.ctx;
  if (!ctx || this.playing) return this;

  this._osc = ctx.createOscillator();
  this._osc.type = this.waveform;
  this._osc.frequency.value = this.baseFrequency;

  this._filter = ctx.createBiquadFilter();
  this._filter.type = 'lowpass';
  this._filter.frequency.value = 18000;
  this._filter.Q.value = 1.2;

  this._dryGain = ctx.createGain();
  this._dryGain.gain.value = 0.0;

  this._wetGain = ctx.createGain();
  this._wetGain.gain.value = 0.0;

  if (ctx.createStereoPanner) {
    this._panner = ctx.createStereoPanner();
    this._panner.pan.value = 0.0;
    this._osc.connect(this._filter);
    this._filter.connect(this._panner);
    this._panner.connect(this._dryGain);
    this._panner.connect(this._wetGain);
  } else {
    this._osc.connect(this._filter);
    this._filter.connect(this._dryGain);
    this._filter.connect(this._wetGain);
  }

  this._dryGain.connect(this.engine.masterGain);
  if (this.engine.reverbInput) {
    this._wetGain.connect(this.engine.reverbInput);
  }

  this._osc.start();
  this.playing = true;
  return this;
};

FW.AudioSource4D.prototype.stop = function () {
  if (!this.playing) return;
  try {
    if (this._osc) {
      this._osc.stop();
      this._osc.disconnect();
    }
    if (this._filter) this._filter.disconnect();
    if (this._dryGain) this._dryGain.disconnect();
    if (this._wetGain) this._wetGain.disconnect();
    if (this._panner) this._panner.disconnect();
  } catch (e) {}
  this._osc = null;
  this._filter = null;
  this._dryGain = null;
  this._wetGain = null;
  this._panner = null;
  this.playing = false;
};

/**
 * Updates 4D Doppler frequency shift, 4D inverse-distance attenuation, stereo pan,
 * and W-slice spectral low-pass cutoff relative to listener position and velocity (Zero-GC).
 * @param {FW.Vector4} listenerPos
 * @param {FW.Vector4} listenerVel
 * @param {number} speedOfSound4D
 */
FW.AudioSource4D.prototype.update = function (listenerPos, listenerVel, speedOfSound4D) {
  if (!this.playing || !this.engine || !this.engine.ctx) return;

  if (this.entity && this.entity.position) {
    this.position.copy(this.entity.position);
    if (this.entity.velocity) this.velocity.copy(this.entity.velocity);
  }

  this._rel.copy(this.position).sub(listenerPos);
  var dist4 = this._rel.length();
  var dw = Math.abs(this._rel.w);

  // 1) 4D Euclidean inverse-distance attenuation
  var clampedDist = Math.max(this.refDistance, Math.min(this.maxDistance, dist4));
  var atten = dist4 >= this.maxDistance
    ? 0.0
    : this.refDistance / (this.refDistance + (clampedDist - this.refDistance));

  // 2) W-axis spectral low-pass occlusion (sounds in distant W-slices become muffled & reverberant)
  var wNorm = Math.min(1.0, dw / Math.max(0.01, this.wCutoffRange));
  var cutoff = 18000.0 * Math.pow(1.0 - wNorm * 0.92, 2.2) + 180.0;

  // 3) 4D Doppler shift along 4D line-of-sight unit vector (includes W-velocity approach!)
  var freq = this.baseFrequency;
  if (dist4 > 1e-4 && this.dopplerFactor > 0) {
    var invDist = 1.0 / dist4;
    var ux = this._rel.x * invDist;
    var uy = this._rel.y * invDist;
    var uz = this._rel.z * invDist;
    var uw = this._rel.w * invDist;

    // Radial velocity away from listener: positive = receding, negative = approaching
    var vSourceRadial = this.velocity.x * ux + this.velocity.y * uy + this.velocity.z * uz + this.velocity.w * uw;
    var vListenerRadial = listenerVel.x * ux + listenerVel.y * uy + listenerVel.z * uz + listenerVel.w * uw;

    var c = Math.max(10.0, speedOfSound4D);
    var denom = Math.max(c * 0.25, c + vSourceRadial * this.dopplerFactor);
    var numer = Math.max(c * 0.25, c + vListenerRadial * this.dopplerFactor);
    freq = this.baseFrequency * (numer / denom);
  }

  var now = this.engine.ctx.currentTime;
  this._osc.frequency.setTargetAtTime(freq, now, 0.02);
  this._filter.frequency.setTargetAtTime(cutoff, now, 0.03);

  var dryLevel = this.gain * atten * (1.0 - wNorm * 0.55);
  var wetLevel = this.gain * atten * (this.reverbSend + wNorm * 0.45);
  this._dryGain.gain.setTargetAtTime(dryLevel, now, 0.025);
  this._wetGain.gain.setTargetAtTime(wetLevel, now, 0.025);

  if (this._panner) {
    var pan = Math.max(-1.0, Math.min(1.0, this._rel.x / Math.max(1.5, dist4)));
    this._panner.pan.setTargetAtTime(pan, now, 0.025);
  }
};

/**
 * Extended 4D Web Audio Engine with 4D Doppler tracking, W-hyperplane harmonic reverb bus,
 * and procedural hyperspace warp/portal sound effects.
 * @class
 * @param {Object} [options]
 */
FW.HyperspaceAudio4D = function HyperspaceAudio4D(options) {
  var opts = options || {};
  this.speedOfSound4D = opts.speedOfSound4D !== undefined ? opts.speedOfSound4D : 42.0;
  this.reverbDecay = opts.reverbDecay !== undefined ? opts.reverbDecay : 0.62;
  this.reverbDelayTime = opts.reverbDelayTime !== undefined ? opts.reverbDelayTime : 0.14;
  this.masterVolume = opts.masterVolume !== undefined ? opts.masterVolume : 0.7;

  this.ctx = null;
  this.masterGain = null;
  this.reverbInput = null;
  this._delayL = null;
  this._delayR = null;
  this._feedbackL = null;
  this._feedbackR = null;
  this._reverbFilter = null;

  this.sources = [];
  this.listenerPosition = new FW.Vector4(0, 0, 0, 0);
  this.listenerVelocity = new FW.Vector4(0, 0, 0, 0);
  this._prevListenerPos = new FW.Vector4(0, 0, 0, 0);
  this._hasPrevListener = false;
};

/**
 * Initializes or resumes the Web Audio API context and builds the stereo hyperspace reverb network.
 * @returns {FW.HyperspaceAudio4D}
 */
FW.HyperspaceAudio4D.prototype.unlock = function () {
  if (!this.ctx) {
    var AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return this;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.masterVolume;
    this.masterGain.connect(this.ctx.destination);

    // Cross-coupled stereo delay reverb simulating 4D W-hyperplane reflections
    this.reverbInput = this.ctx.createGain();
    this.reverbInput.gain.value = 0.85;

    this._reverbFilter = this.ctx.createBiquadFilter();
    this._reverbFilter.type = 'lowpass';
    this._reverbFilter.frequency.value = 3200;

    this._delayL = this.ctx.createDelay(1.0);
    this._delayR = this.ctx.createDelay(1.0);
    this._delayL.delayTime.value = this.reverbDelayTime;
    this._delayR.delayTime.value = this.reverbDelayTime * 1.37;

    this._feedbackL = this.ctx.createGain();
    this._feedbackR = this.ctx.createGain();
    this._feedbackL.gain.value = this.reverbDecay;
    this._feedbackR.gain.value = this.reverbDecay;

    this.reverbInput.connect(this._reverbFilter);
    this._reverbFilter.connect(this._delayL);
    this._reverbFilter.connect(this._delayR);

    this._delayL.connect(this._feedbackL);
    this._feedbackL.connect(this._delayR);
    this._delayR.connect(this._feedbackR);
    this._feedbackR.connect(this._delayL);

    this._delayL.connect(this.masterGain);
    this._delayR.connect(this.masterGain);
  }
  if (this.ctx && this.ctx.state === 'suspended') {
    this.ctx.resume();
  }
  return this;
};

FW.HyperspaceAudio4D.prototype.createSource = function (options) {
  var src = new FW.AudioSource4D(this, options);
  this.sources.push(src);
  return src;
};

FW.HyperspaceAudio4D.prototype.removeSource = function (src) {
  if (!src) return;
  src.stop();
  var idx = this.sources.indexOf(src);
  if (idx !== -1) this.sources.splice(idx, 1);
};

/**
 * Plays a procedural 4D portal/wormhole warp sweep modulated by `deltaW` jump distance.
 * @param {number} [deltaW=1.0]
 */
FW.HyperspaceAudio4D.prototype.playPortalWarp = function (deltaW) {
  this.unlock();
  if (!this.ctx) return;

  var now = this.ctx.currentTime;
  var dw = Math.min(6.0, Math.abs(deltaW !== undefined ? deltaW : 1.0));
  var startFreq = 160 + dw * 90;
  var peakFreq = 640 + dw * 260;

  var osc = this.ctx.createOscillator();
  var gain = this.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(peakFreq, now + 0.14);
  osc.frequency.exponentialRampToValueAtTime(startFreq * 0.75, now + 0.42);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.28, now + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

  osc.connect(gain);
  gain.connect(this.masterGain);
  if (this.reverbInput) gain.connect(this.reverbInput);

  osc.start(now);
  osc.stop(now + 0.46);
};

/**
 * Updates listener 4D kinematics from `camera` (or `playerController`) and steps all 4D sources (Zero-GC).
 * @param {FW.Camera4D} camera
 * @param {number} dt
 * @param {FW.Vector4} [explicitVelocity]
 */
FW.HyperspaceAudio4D.prototype.update = function (camera, dt, explicitVelocity) {
  if (!this.ctx || !camera) return;

  var pos = camera.getEffectivePosition ? camera.getEffectivePosition() : camera.position;
  this.listenerPosition.copy(pos);

  if (explicitVelocity) {
    this.listenerVelocity.copy(explicitVelocity);
  } else if (this._hasPrevListener && dt > 1e-5) {
    this.listenerVelocity.copy(this.listenerPosition).sub(this._prevListenerPos).multiplyScalar(1.0 / dt);
  } else {
    this.listenerVelocity.set(0, 0, 0, 0);
  }
  this._prevListenerPos.copy(this.listenerPosition);
  this._hasPrevListener = true;

  for (var i = 0; i < this.sources.length; i++) {
    this.sources[i].update(this.listenerPosition, this.listenerVelocity, this.speedOfSound4D);
  }
};

FW.HyperspaceAudio4D.prototype.dispose = function () {
  for (var i = 0; i < this.sources.length; i++) {
    this.sources[i].stop();
  }
  this.sources.length = 0;
  if (this.ctx && this.ctx.state !== 'closed') {
    this.ctx.close();
  }
  this.ctx = null;
};

// Integrate IKSolver4D & HyperspaceAudio4D into Scene4D
FW.Scene4D.prototype.enableIK = function () {
  if (!this.ikSolver) this.ikSolver = new FW.IKSolver4D();
  return this.ikSolver;
};

FW.Scene4D.prototype.enableHyperspaceAudio = function (options) {
  if (!this.hyperspaceAudio) this.hyperspaceAudio = new FW.HyperspaceAudio4D(options);
  return this.hyperspaceAudio;
};

var _BaseSceneUpdateCh16 = FW.Scene4D.prototype.update;
FW.Scene4D.prototype.update = function (dt) {
  _BaseSceneUpdateCh16.call(this, dt);
  if (this.ikSolver) {
    this.ikSolver.update();
  }
  if (this.hyperspaceAudio && this.activeCamera) {
    var vel = this.playerController ? this.playerController.velocity : null;
    this.hyperspaceAudio.update(this.activeCamera, dt, vel);
  }
};

var _BaseSceneRenderCh16 = FW.Scene4D.prototype.render;
FW.Scene4D.prototype.render = function (renderer, camera) {
  _BaseSceneRenderCh16.call(this, renderer, camera);
  if (this.ikSolver) {
    this.ikSolver.renderDebug(renderer);
  }
};

// ============================================================================
// 17. 4D SPATIAL NAVIGATION GRAPH & A* PATHFINDING (FW.NavGraph4D)
// ============================================================================

/**
 * 4D Navigation Node representing a traversable point in (X, Y, Z, W) hyperspace.
 * @class
 * @param {number} id
 * @param {FW.Vector4} position
 * @param {Object} [options]
 */
FW.NavNode4D = function NavNode4D(id, position, options) {
  var opts = options || {};
  this.id = id;
  this.position = position ? position.clone() : new FW.Vector4(0, 0, 0, 0);
  this.costMultiplier = opts.costMultiplier !== undefined ? opts.costMultiplier : 1.0;
  this.walkable = opts.walkable !== undefined ? !!opts.walkable : true;
  this.tag = opts.tag || 'default';
  // Adjacency lists stored in parallel typed/plain arrays for Zero-GC traversal
  this.neighbors = [];
  this.edgeCosts = [];
  this.edgeFlags = []; // 0 = spatial/W walk, 1 = portal warp
};

/**
 * 4D Spatial Navigation Graph & Zero-GC A* Pathfinder across (X, Y, Z, W),
 * supporting `HyperTerrain4D` elevation sampling and `Portal4D` wormhole links.
 * @class
 * @param {Object} [options]
 */
FW.NavGraph4D = function NavGraph4D(options) {
  var opts = options || {};
  this.nodes = [];
  this.wCostWeight = opts.wCostWeight !== undefined ? opts.wCostWeight : 1.0;
  this.maxSlopeY = opts.maxSlopeY !== undefined ? opts.maxSlopeY : 0.65;

  // Pre-allocated Zero-GC A* search buffers (dynamically resized only when node count grows)
  this._capacity = 0;
  this._gScore = null;
  this._fScore = null;
  this._cameFrom = null;
  this._closed = null;
  this._inOpen = null;
  this._heapNodes = null;
  this._heapPos = null;
  this._heapSize = 0;
};

FW.NavGraph4D.prototype._ensureCapacity = function (cap) {
  if (this._capacity >= cap) return;
  var newCap = Math.max(64, cap * 2);
  this._capacity = newCap;
  this._gScore = new Float32Array(newCap);
  this._fScore = new Float32Array(newCap);
  this._cameFrom = new Int32Array(newCap);
  this._closed = new Uint8Array(newCap);
  this._inOpen = new Uint8Array(newCap);
  this._heapNodes = new Int32Array(newCap);
  this._heapPos = new Int32Array(newCap);
};

/**
 * Adds a 4D navigation node and returns its assigned node instance.
 * @param {FW.Vector4} position
 * @param {Object} [options]
 * @returns {FW.NavNode4D}
 */
FW.NavGraph4D.prototype.addNode = function (position, options) {
  var id = this.nodes.length;
  var node = new FW.NavNode4D(id, position, options);
  this.nodes.push(node);
  this._ensureCapacity(this.nodes.length);
  return node;
};

/**
 * Connects two 4D navigation nodes with weighted 4D Euclidean distance (including W-axis cost).
 * @param {number} idA
 * @param {number} idB
 * @param {boolean} [bidirectional=true]
 * @param {number} [customCost]
 * @param {number} [flag=0] 0 = continuous 4D step, 1 = 4D portal transition
 */
FW.NavGraph4D.prototype.connect = function (idA, idB, bidirectional, customCost, flag) {
  var a = this.nodes[idA];
  var b = this.nodes[idB];
  if (!a || !b || idA === idB) return;

  var cost = customCost !== undefined ? customCost : this.computeWeightedDistance(a.position, b.position);
  var edgeFlag = flag !== undefined ? flag : 0;

  a.neighbors.push(idB);
  a.edgeCosts.push(cost * b.costMultiplier);
  a.edgeFlags.push(edgeFlag);

  if (bidirectional !== false) {
    b.neighbors.push(idA);
    b.edgeCosts.push(cost * a.costMultiplier);
    b.edgeFlags.push(edgeFlag);
  }
};

/**
 * Computes weighted 4D Euclidean heuristic/edge distance `sqrt(dx^2 + dy^2 + dz^2 + (wWeight * dw)^2)` (Zero-GC).
 * @param {FW.Vector4} pA
 * @param {FW.Vector4} pB
 * @returns {number}
 */
FW.NavGraph4D.prototype.computeWeightedDistance = function (pA, pB) {
  var dx = pB.x - pA.x;
  var dy = pB.y - pA.y;
  var dz = pB.z - pA.z;
  var dw = (pB.w - pA.w) * this.wCostWeight;
  return Math.sqrt(dx * dx + dy * dy + dz * dz + dw * dw);
};

/**
 * Builds a 4D lattice navigation grid across `(X, Z, W)` automatically conforming `Y`
 * to a `FW.HyperTerrain4D` surface (or flat `baseY`) and optionally linking `Portal4D` pairs.
 * @param {Object} [options]
 * @returns {FW.NavGraph4D}
 */
FW.NavGraph4D.prototype.buildLattice4D = function (options) {
  var opts = options || {};
  var minX = opts.minX !== undefined ? opts.minX : -12;
  var maxX = opts.maxX !== undefined ? opts.maxX : 12;
  var minZ = opts.minZ !== undefined ? opts.minZ : -12;
  var maxZ = opts.maxZ !== undefined ? opts.maxZ : 12;
  var minW = opts.minW !== undefined ? opts.minW : -3;
  var maxW = opts.maxW !== undefined ? opts.maxW : 3;

  var stepsX = Math.max(2, (opts.stepsX !== undefined ? opts.stepsX : 8) | 0);
  var stepsZ = Math.max(2, (opts.stepsZ !== undefined ? opts.stepsZ : 8) | 0);
  var stepsW = Math.max(1, (opts.stepsW !== undefined ? opts.stepsW : 5) | 0);
  var baseY = opts.baseY !== undefined ? opts.baseY : 0.0;
  var yOffset = opts.yOffset !== undefined ? opts.yOffset : 0.5;
  var terrain = opts.terrain || null;
  var portals = opts.portals || null;
  var diagonalXZ = opts.diagonalXZ !== undefined ? !!opts.diagonalXZ : true;

  this.clear();
  var gridIds = new Int32Array(stepsX * stepsZ * stepsW);
  var dx = stepsX > 1 ? (maxX - minX) / (stepsX - 1) : 0;
  var dz = stepsZ > 1 ? (maxZ - minZ) / (stepsZ - 1) : 0;
  var dw = stepsW > 1 ? (maxW - minW) / (stepsW - 1) : 0;

  var sampleRes = { height: baseY, normal: new FW.Vector4(0, 1, 0, 0), deltaW: 0 };
  var pos = new FW.Vector4();

  for (var iw = 0; iw < stepsW; iw++) {
    var w = minW + iw * dw;
    for (var iz = 0; iz < stepsZ; iz++) {
      var z = minZ + iz * dz;
      for (var ix = 0; ix < stepsX; ix++) {
        var x = minX + ix * dx;
        var y = baseY + yOffset;
        var walkable = true;

        if (terrain) {
          terrain.sampleSurface4D(x, z, w, sampleRes);
          y = sampleRes.height + yOffset;
          if (sampleRes.normal.y < this.maxSlopeY) {
            walkable = false;
          }
        }

        pos.set(x, y, z, w);
        var node = this.addNode(pos, { walkable: walkable });
        gridIds[(iw * stepsZ + iz) * stepsX + ix] = node.id;
      }
    }
  }

  // Connect adjacent nodes in X, Z, and W dimensions
  for (var wIdx = 0; wIdx < stepsW; wIdx++) {
    for (var zIdx = 0; zIdx < stepsZ; zIdx++) {
      for (var xIdx = 0; xIdx < stepsX; xIdx++) {
        var curId = gridIds[(wIdx * stepsZ + zIdx) * stepsX + xIdx];
        if (!this.nodes[curId].walkable) continue;

        if (xIdx + 1 < stepsX) {
          var rightId = gridIds[(wIdx * stepsZ + zIdx) * stepsX + (xIdx + 1)];
          if (this.nodes[rightId].walkable) this.connect(curId, rightId, true);
        }
        if (zIdx + 1 < stepsZ) {
          var fwdId = gridIds[(wIdx * stepsZ + (zIdx + 1)) * stepsX + xIdx];
          if (this.nodes[fwdId].walkable) this.connect(curId, fwdId, true);
        }
        if (wIdx + 1 < stepsW) {
          var wNextId = gridIds[((wIdx + 1) * stepsZ + zIdx) * stepsX + xIdx];
          if (this.nodes[wNextId].walkable) this.connect(curId, wNextId, true);
        }
        if (diagonalXZ && xIdx + 1 < stepsX && zIdx + 1 < stepsZ) {
          var diagId = gridIds[(wIdx * stepsZ + (zIdx + 1)) * stepsX + (xIdx + 1)];
          if (this.nodes[diagId].walkable) this.connect(curId, diagId, true);
        }
      }
    }
  }

  // Link paired 4D Portals with low-cost wormhole edges
  if (Array.isArray(portals)) {
    for (var p = 0; p < portals.length; p++) {
      var portal = portals[p];
      if (!portal || !portal.active || !portal.linkedPortal) continue;
      var startNode = this.findNearestNode(portal.position, true);
      var endNode = this.findNearestNode(portal.linkedPortal.position, true);
      if (startNode && endNode && startNode.id !== endNode.id) {
        this.connect(startNode.id, endNode.id, false, 0.25, 1);
      }
    }
  }

  return this;
};

FW.NavGraph4D.prototype.clear = function () {
  this.nodes.length = 0;
};

/**
 * Finds the nearest walkable `FW.NavNode4D` to `position` in 4D weighted space (Zero-GC).
 * @param {FW.Vector4} position
 * @param {boolean} [requireWalkable=true]
 * @returns {FW.NavNode4D|null}
 */
FW.NavGraph4D.prototype.findNearestNode = function (position, requireWalkable) {
  var bestNode = null;
  var bestDist = Infinity;
  var reqWalk = requireWalkable !== false;

  for (var i = 0; i < this.nodes.length; i++) {
    var n = this.nodes[i];
    if (reqWalk && !n.walkable) continue;
    var d = this.computeWeightedDistance(position, n.position);
    if (d < bestDist) {
      bestDist = d;
      bestNode = n;
    }
  }
  return bestNode;
};

// Binary min-heap helpers for Zero-GC 4D A*
FW.NavGraph4D.prototype._heapPush = function (nodeId) {
  var idx = this._heapSize++;
  this._heapNodes[idx] = nodeId;
  this._heapPos[nodeId] = idx;
  this._inOpen[nodeId] = 1;
  this._heapSiftUp(idx);
};

FW.NavGraph4D.prototype._heapPop = function () {
  var top = this._heapNodes[0];
  this._inOpen[top] = 0;
  this._heapPos[top] = -1;
  var lastIdx = --this._heapSize;
  if (lastIdx > 0) {
    var moved = this._heapNodes[lastIdx];
    this._heapNodes[0] = moved;
    this._heapPos[moved] = 0;
    this._heapSiftDown(0);
  }
  return top;
};

FW.NavGraph4D.prototype._heapSiftUp = function (idx) {
  var fScore = this._fScore;
  var heapNodes = this._heapNodes;
  var heapPos = this._heapPos;
  var node = heapNodes[idx];
  var score = fScore[node];

  while (idx > 0) {
    var parentIdx = (idx - 1) >> 1;
    var parentNode = heapNodes[parentIdx];
    if (score >= fScore[parentNode]) break;
    heapNodes[idx] = parentNode;
    heapPos[parentNode] = idx;
    idx = parentIdx;
  }
  heapNodes[idx] = node;
  heapPos[node] = idx;
};

FW.NavGraph4D.prototype._heapSiftDown = function (idx) {
  var fScore = this._fScore;
  var heapNodes = this._heapNodes;
  var heapPos = this._heapPos;
  var size = this._heapSize;
  var node = heapNodes[idx];
  var score = fScore[node];

  while (true) {
    var left = (idx << 1) + 1;
    if (left >= size) break;
    var right = left + 1;
    var smallest = left;
    if (right < size && fScore[heapNodes[right]] < fScore[heapNodes[left]]) {
      smallest = right;
    }
    var childNode = heapNodes[smallest];
    if (score <= fScore[childNode]) break;
    heapNodes[idx] = childNode;
    heapPos[childNode] = idx;
    idx = smallest;
  }
  heapNodes[idx] = node;
  heapPos[node] = idx;
};

/**
 * Computes the optimal 4D path from `startPos` to `goalPos` across `(X, Y, Z, W)` and portals,
 * writing waypoints into `outWaypoints` (or returning a newly populated array) (Zero-GC during search).
 * @param {FW.Vector4} startPos
 * @param {FW.Vector4} goalPos
 * @param {Array<FW.Vector4>} [outWaypoints]
 * @returns {Array<FW.Vector4>|null}
 */
FW.NavGraph4D.prototype.findPath = function (startPos, goalPos, outWaypoints) {
  var count = this.nodes.length;
  if (count === 0) return null;
  this._ensureCapacity(count);

  var startNode = this.findNearestNode(startPos, true);
  var goalNode = this.findNearestNode(goalPos, true);
  if (!startNode || !goalNode) return null;

  var gScore = this._gScore;
  var fScore = this._fScore;
  var cameFrom = this._cameFrom;
  var closed = this._closed;
  var inOpen = this._inOpen;

  for (var i = 0; i < count; i++) {
    gScore[i] = Infinity;
    fScore[i] = Infinity;
    cameFrom[i] = -1;
    closed[i] = 0;
    inOpen[i] = 0;
  }
  this._heapSize = 0;

  var startId = startNode.id;
  var goalId = goalNode.id;
  gScore[startId] = 0.0;
  fScore[startId] = this.computeWeightedDistance(startNode.position, goalNode.position);
  this._heapPush(startId);

  var found = false;
  while (this._heapSize > 0) {
    var currentId = this._heapPop();
    if (currentId === goalId) {
      found = true;
      break;
    }
    closed[currentId] = 1;

    var curNode = this.nodes[currentId];
    var neighbors = curNode.neighbors;
    var costs = curNode.edgeCosts;
    var curG = gScore[currentId];

    for (var e = 0; e < neighbors.length; e++) {
      var nbId = neighbors[e];
      if (closed[nbId]) continue;
      var nbNode = this.nodes[nbId];
      if (!nbNode || !nbNode.walkable) continue;

      var tentativeG = curG + costs[e];
      if (tentativeG < gScore[nbId]) {
        cameFrom[nbId] = currentId;
        gScore[nbId] = tentativeG;
        fScore[nbId] = tentativeG + this.computeWeightedDistance(nbNode.position, goalNode.position);
        if (!inOpen[nbId]) {
          this._heapPush(nbId);
        } else {
          this._heapSiftUp(this._heapPos[nbId]);
        }
      }
    }
  }

  if (!found) return null;

  // Reconstruct path into reusable waypoint list
  var result = outWaypoints || [];
  var chain = [];
  var trace = goalId;
  while (trace !== -1) {
    chain.push(trace);
    trace = cameFrom[trace];
  }

  var totalPoints = chain.length + 1;
  while (result.length < totalPoints) {
    result.push(new FW.Vector4());
  }
  result.length = totalPoints;

  var outIdx = 0;
  for (var k = chain.length - 1; k >= 0; k--) {
    result[outIdx++].copy(this.nodes[chain[k]].position);
  }
  result[outIdx].copy(goalPos);
  return result;
};

/**
 * Renders 4D navigation nodes and edges (highlighting W-transitions and portal links) via `Renderer4D` (Zero-GC).
 * @param {FW.Renderer4D} renderer
 */
FW.NavGraph4D.prototype.renderDebug = function (renderer) {
  if (!renderer || this.nodes.length === 0) return;
  for (var i = 0; i < this.nodes.length; i++) {
    var n = this.nodes[i];
    if (!n.walkable) continue;
    for (var e = 0; e < n.neighbors.length; e++) {
      var nbId = n.neighbors[e];
      var flag = n.edgeFlags[e];
      if (flag === 0 && nbId < n.id) continue;
      var nb = this.nodes[nbId];
      if (!nb) continue;
      if (flag === 1) {
        renderer.drawLine4D(n.position, nb.position, 1.0, 0.35, 0.95, 0.85);
      } else if (Math.abs(n.position.w - nb.position.w) > 1e-3) {
        renderer.drawLine4D(n.position, nb.position, 0.55, 0.45, 1.0, 0.45);
      } else {
        renderer.drawLine4D(n.position, nb.position, 0.2, 0.85, 0.65, 0.35);
      }
    }
  }
};


// ============================================================================
// 18. 4D STATE SNAPSHOT & REPLAY TIMELINE SYSTEM (FW.ReplayRecorder4D)
// ============================================================================

/**
 * Zero-GC 4D State Snapshot & Replay Timeline Recorder.
 * Records full 4D kinematics (position X/Y/Z/W, velocity X/Y/Z/W, 16-float 4D rotation matrix,
 * scale, and camera W-slice) into a pre-allocated ring `Float32Array` for instant time-scrubbing,
 * slow-motion playback, ghost trail visualization, and binary export/import.
 * @class
 * @param {Object} [options]
 */
FW.ReplayRecorder4D = function ReplayRecorder4D(options) {
  var opts = options || {};
  this.maxFrames = opts.maxFrames !== undefined ? Math.max(16, opts.maxFrames | 0) : 1800; // 30s @ 60fps
  this.maxEntities = opts.maxEntities !== undefined ? Math.max(1, opts.maxEntities | 0) : 64;
  this.sampleInterval = opts.sampleInterval !== undefined ? opts.sampleInterval : (1 / 60);

  // Per-entity slot layout (26 floats):
  // [0..3]: pos(x,y,z,w), [4..7]: vel(x,y,z,w), [8..23]: rotMatrix4D(16), [24]: scale, [25]: activeFlag
  this.entityStride = 26;
  // Per-frame header layout (10 floats):
  // [0]: timestamp, [1]: entityCount, [2..5]: camPos(x,y,z,w), [6..9]: camTarget(x,y,z,w)
  this.headerStride = 10;
  this.frameStride = this.headerStride + this.maxEntities * this.entityStride;

  this._buffer = new Float32Array(this.maxFrames * this.frameStride);
  this._timestamps = new Float64Array(this.maxFrames);

  this.mode = 'idle'; // 'idle' | 'recording' | 'playback'
  this.frameCount = 0;
  this.writeCursor = 0;
  this.elapsedTime = 0.0;
  this._accumTime = 0.0;

  this.playbackTime = 0.0;
  this.playbackSpeed = 1.0;
  this.loopPlayback = true;

  // Scratch vectors for ghost trajectory rendering
  this._ghostA = new FW.Vector4();
  this._ghostB = new FW.Vector4();
};

FW.EventEmitter.mixin(FW.ReplayRecorder4D);

/**
 * Starts or restarts recording 4D snapshots from timestamp 0 (Zero-GC).
 * @returns {FW.ReplayRecorder4D}
 */
FW.ReplayRecorder4D.prototype.startRecording = function () {
  this.frameCount = 0;
  this.writeCursor = 0;
  this.elapsedTime = 0.0;
  this._accumTime = 0.0;
  this.mode = 'recording';
  this.emit('recordStart');
  return this;
};

FW.ReplayRecorder4D.prototype.stop = function () {
  this.mode = 'idle';
  this.emit('stop');
  return this;
};

/**
 * Enters replay playback mode at `startTime` (defaulting to the oldest recorded frame).
 * @param {number} [startTime]
 * @param {number} [speed=1.0]
 * @returns {FW.ReplayRecorder4D}
 */
FW.ReplayRecorder4D.prototype.startPlayback = function (startTime, speed) {
  if (this.frameCount === 0) return this;
  this.mode = 'playback';
  this.playbackSpeed = speed !== undefined ? speed : 1.0;
  var minT = this.getStartTime();
  var maxT = this.getEndTime();
  this.playbackTime = startTime !== undefined
    ? Math.max(minT, Math.min(maxT, startTime))
    : minT;
  this.emit('playbackStart', this.playbackTime);
  return this;
};

FW.ReplayRecorder4D.prototype.getStartTime = function () {
  if (this.frameCount === 0) return 0.0;
  var oldestSlot = this.frameCount < this.maxFrames ? 0 : this.writeCursor;
  return this._timestamps[oldestSlot];
};

FW.ReplayRecorder4D.prototype.getEndTime = function () {
  if (this.frameCount === 0) return 0.0;
  var newestSlot = (this.writeCursor - 1 + this.maxFrames) % this.maxFrames;
  return this._timestamps[newestSlot];
};

FW.ReplayRecorder4D.prototype.getDuration = function () {
  return Math.max(0.0, this.getEndTime() - this.getStartTime());
};

/**
 * Captures one complete 4D world snapshot into the pre-allocated ring buffer (Zero-GC).
 * @param {Array<FW.Entity4D>} entities
 * @param {FW.Camera4D} [camera]
 * @param {number} [timestamp]
 */
FW.ReplayRecorder4D.prototype.captureFrame = function (entities, camera, timestamp) {
  var slot = this.writeCursor;
  var base = slot * this.frameStride;
  var buf = this._buffer;
  var ts = timestamp !== undefined ? timestamp : this.elapsedTime;

  this._timestamps[slot] = ts;
  buf[base] = ts;

  // Record camera 4D position and target
  if (camera && camera.position) {
    buf[base + 2] = camera.position.x;
    buf[base + 3] = camera.position.y;
    buf[base + 4] = camera.position.z;
    buf[base + 5] = camera.position.w;
  }
  if (camera && camera.target) {
    buf[base + 6] = camera.target.x;
    buf[base + 7] = camera.target.y;
    buf[base + 8] = camera.target.z;
    buf[base + 9] = camera.target.w;
  }

  var count = entities ? Math.min(this.maxEntities, entities.length) : 0;
  var recordedCount = 0;

  for (var i = 0; i < count; i++) {
    var ent = entities[i];
    if (!ent || ent.isHyperTerrain4D || ent.isPortal4D) continue;

    var eOff = base + this.headerStride + recordedCount * this.entityStride;
    var pos = ent.position;
    var vel = ent.velocity;

    buf[eOff] = pos ? pos.x : 0;
    buf[eOff + 1] = pos ? pos.y : 0;
    buf[eOff + 2] = pos ? pos.z : 0;
    buf[eOff + 3] = pos ? pos.w : 0;

    buf[eOff + 4] = vel ? vel.x : 0;
    buf[eOff + 5] = vel ? vel.y : 0;
    buf[eOff + 6] = vel ? vel.z : 0;
    buf[eOff + 7] = vel ? vel.w : 0;

    var matEl = ent.transform && ent.transform.rotationMatrix
      ? ent.transform.rotationMatrix.elements
      : null;
    if (matEl) {
      for (var m = 0; m < 16; m++) {
        buf[eOff + 8 + m] = matEl[m];
      }
    } else {
      // Identity 4x4
      for (var id = 0; id < 16; id++) {
        buf[eOff + 8 + id] = (id % 5 === 0) ? 1.0 : 0.0;
      }
    }

    buf[eOff + 24] = ent.transform && ent.transform.scale !== undefined ? ent.transform.scale : 1.0;
    buf[eOff + 25] = ent.visible !== false ? 1.0 : 0.0;
    recordedCount++;
  }

  buf[base + 1] = recordedCount;
  this.writeCursor = (slot + 1) % this.maxFrames;
  if (this.frameCount < this.maxFrames) this.frameCount++;
};

/**
 * Restores and linearly interpolates all recorded 4D entities and camera state at `targetTime` (Zero-GC).
 * @param {number} targetTime
 * @param {Array<FW.Entity4D>} entities
 * @param {FW.Camera4D} [camera]
 * @returns {boolean}
 */
FW.ReplayRecorder4D.prototype.applyTime = function (targetTime, entities, camera) {
  if (this.frameCount === 0) return false;

  var oldestSlot = this.frameCount < this.maxFrames ? 0 : this.writeCursor;
  var newestSlot = (this.writeCursor - 1 + this.maxFrames) % this.maxFrames;
  var minT = this._timestamps[oldestSlot];
  var maxT = this._timestamps[newestSlot];
  var t = Math.max(minT, Math.min(maxT, targetTime));

  // Binary search chronological ring slots
  var lo = 0;
  var hi = this.frameCount - 1;
  while (lo < hi) {
    var mid = (lo + hi + 1) >> 1;
    var midSlot = (oldestSlot + mid) % this.maxFrames;
    if (this._timestamps[midSlot] <= t) lo = mid;
    else hi = mid - 1;
  }

  var slotA = (oldestSlot + lo) % this.maxFrames;
  var slotB = lo + 1 < this.frameCount ? ((oldestSlot + lo + 1) % this.maxFrames) : slotA;
  var tA = this._timestamps[slotA];
  var tB = this._timestamps[slotB];
  var alpha = (slotA !== slotB && tB > tA) ? ((t - tA) / (tB - tA)) : 0.0;
  var invAlpha = 1.0 - alpha;

  var buf = this._buffer;
  var baseA = slotA * this.frameStride;
  var baseB = slotB * this.frameStride;

  // Interpolate camera 4D position and target
  if (camera && camera.position) {
    camera.position.set(
      buf[baseA + 2] * invAlpha + buf[baseB + 2] * alpha,
      buf[baseA + 3] * invAlpha + buf[baseB + 3] * alpha,
      buf[baseA + 4] * invAlpha + buf[baseB + 4] * alpha,
      buf[baseA + 5] * invAlpha + buf[baseB + 5] * alpha
    );
  }
  if (camera && camera.target) {
    camera.target.set(
      buf[baseA + 6] * invAlpha + buf[baseB + 6] * alpha,
      buf[baseA + 7] * invAlpha + buf[baseB + 7] * alpha,
      buf[baseA + 8] * invAlpha + buf[baseB + 8] * alpha,
      buf[baseA + 9] * invAlpha + buf[baseB + 9] * alpha
    );
  }

  // Restore 4D entities
  var recCount = Math.min(buf[baseA + 1] | 0, buf[baseB + 1] | 0);
  var slotCursor = 0;

  if (entities) {
    for (var i = 0; i < entities.length && slotCursor < recCount; i++) {
      var ent = entities[i];
      if (!ent || ent.isHyperTerrain4D || ent.isPortal4D) continue;

      var offA = baseA + this.headerStride + slotCursor * this.entityStride;
      var offB = baseB + this.headerStride + slotCursor * this.entityStride;

      if (ent.position) {
        ent.position.set(
          buf[offA] * invAlpha + buf[offB] * alpha,
          buf[offA + 1] * invAlpha + buf[offB + 1] * alpha,
          buf[offA + 2] * invAlpha + buf[offB + 2] * alpha,
          buf[offA + 3] * invAlpha + buf[offB + 3] * alpha
        );
      }
      if (ent.velocity) {
        ent.velocity.set(
          buf[offA + 4] * invAlpha + buf[offB + 4] * alpha,
          buf[offA + 5] * invAlpha + buf[offB + 5] * alpha,
          buf[offA + 6] * invAlpha + buf[offB + 6] * alpha,
          buf[offA + 7] * invAlpha + buf[offB + 7] * alpha
        );
      }
      if (ent.transform) {
        if (ent.transform.position && ent.position) {
          ent.transform.position.copy(ent.position);
        }
        if (ent.transform.rotationMatrix) {
          var dstMat = ent.transform.rotationMatrix.elements;
          for (var m = 0; m < 16; m++) {
            dstMat[m] = buf[offA + 8 + m] * invAlpha + buf[offB + 8 + m] * alpha;
          }
        }
        ent.transform.scale = buf[offA + 24] * invAlpha + buf[offB + 24] * alpha;
      }
      ent.visible = buf[offA + 25] > 0.5;
      slotCursor++;
    }
  }

  return true;
};

/**
 * Advances recording or playback by `dt` seconds (Zero-GC).
 * @param {number} dt
 * @param {Array<FW.Entity4D>} entities
 * @param {FW.Camera4D} [camera]
 */
FW.ReplayRecorder4D.prototype.update = function (dt, entities, camera) {
  if (this.mode === 'recording') {
    this.elapsedTime += dt;
    this._accumTime += dt;
    if (this._accumTime >= this.sampleInterval) {
      this._accumTime %= this.sampleInterval;
      this.captureFrame(entities, camera, this.elapsedTime);
    }
  } else if (this.mode === 'playback' && this.frameCount > 0) {
    var minT = this.getStartTime();
    var maxT = this.getEndTime();
    this.playbackTime += dt * this.playbackSpeed;
    if (this.playbackTime > maxT) {
      if (this.loopPlayback && maxT > minT) {
        this.playbackTime = minT + ((this.playbackTime - minT) % (maxT - minT));
      } else {
        this.playbackTime = maxT;
        this.mode = 'idle';
        this.emit('playbackComplete');
      }
    } else if (this.playbackTime < minT) {
      this.playbackTime = minT;
    }
    this.applyTime(this.playbackTime, entities, camera);
  }
};

/**
 * Renders 4D ghost trajectories of recorded entities across `(X, Y, Z, W)` via `Renderer4D` (Zero-GC).
 * @param {FW.Renderer4D} renderer
 * @param {number} [entitySlotIndex=0]
 * @param {number} [strideStep=2]
 */
FW.ReplayRecorder4D.prototype.renderGhostTrail = function (renderer, entitySlotIndex, strideStep) {
  if (!renderer || this.frameCount < 2) return;
  var slotIdx = entitySlotIndex || 0;
  var step = Math.max(1, strideStep || 2);
  var oldestSlot = this.frameCount < this.maxFrames ? 0 : this.writeCursor;
  var buf = this._buffer;

  for (var i = 0; i + step < this.frameCount; i += step) {
    var sA = (oldestSlot + i) % this.maxFrames;
    var sB = (oldestSlot + i + step) % this.maxFrames;
    var baseA = sA * this.frameStride;
    var baseB = sB * this.frameStride;
    if (slotIdx >= (buf[baseA + 1] | 0) || slotIdx >= (buf[baseB + 1] | 0)) continue;

    var offA = baseA + this.headerStride + slotIdx * this.entityStride;
    var offB = baseB + this.headerStride + slotIdx * this.entityStride;
    this._ghostA.set(buf[offA], buf[offA + 1], buf[offA + 2], buf[offA + 3]);
    this._ghostB.set(buf[offB], buf[offB + 1], buf[offB + 2], buf[offB + 3]);

    var progress = i / this.frameCount;
    renderer.drawLine4D(this._ghostA, this._ghostB, 0.25 + progress * 0.7, 0.9, 1.0 - progress * 0.4, 0.65);
  }
};

/**
 * Exports recorded frames into a compact binary `ArrayBuffer` for save files or network sharing.
 * @returns {ArrayBuffer}
 */
FW.ReplayRecorder4D.prototype.exportBinary = function () {
  var count = this.frameCount;
  var oldestSlot = count < this.maxFrames ? 0 : this.writeCursor;
  var totalFloats = 4 + count * (1 + this.frameStride);
  var out = new Float32Array(totalFloats);
  out[0] = 0x46573444; // Magic header 'FW4D'
  out[1] = count;
  out[2] = this.maxEntities;
  out[3] = this.frameStride;

  var cursor = 4;
  for (var i = 0; i < count; i++) {
    var slot = (oldestSlot + i) % this.maxFrames;
    out[cursor++] = this._timestamps[slot];
    var srcStart = slot * this.frameStride;
    out.set(this._buffer.subarray(srcStart, srcStart + this.frameStride), cursor);
    cursor += this.frameStride;
  }
  return out.buffer;
};

/**
 * Imports a binary `ArrayBuffer` previously generated by `exportBinary()`.
 * @param {ArrayBuffer} arrayBuffer
 * @returns {boolean}
 */
FW.ReplayRecorder4D.prototype.importBinary = function (arrayBuffer) {
  if (!arrayBuffer) return false;
  var data = new Float32Array(arrayBuffer);
  if (data.length < 4 || data[0] !== 0x46573444) return false;

  var count = Math.min(this.maxFrames, data[1] | 0);
  var stride = data[3] | 0;
  if (stride !== this.frameStride) return false;

  this.frameCount = count;
  this.writeCursor = count % this.maxFrames;
  var cursor = 4;
  for (var i = 0; i < count; i++) {
    this._timestamps[i] = data[cursor++];
    this._buffer.set(data.subarray(cursor, cursor + stride), i * stride);
    cursor += stride;
  }
  this.mode = 'idle';
  return true;
};

// Integrate NavGraph4D & ReplayRecorder4D into Scene4D
FW.Scene4D.prototype.enableNavGraph = function (options) {
  if (!this.navGraph) this.navGraph = new FW.NavGraph4D(options);
  return this.navGraph;
};

FW.Scene4D.prototype.enableReplay = function (options) {
  if (!this.replayRecorder) this.replayRecorder = new FW.ReplayRecorder4D(options);
  return this.replayRecorder;
};

var _BaseSceneUpdateCh18 = FW.Scene4D.prototype.update;
FW.Scene4D.prototype.update = function (dt) {
  if (this.replayRecorder && this.replayRecorder.mode === 'playback') {
    this.replayRecorder.update(dt, this.entities, this.activeCamera);
    return;
  }
  _BaseSceneUpdateCh18.call(this, dt);
  if (this.replayRecorder && this.replayRecorder.mode === 'recording') {
    this.replayRecorder.update(dt, this.entities, this.activeCamera);
  }
};

var _BaseSceneRenderCh18 = FW.Scene4D.prototype.render;
FW.Scene4D.prototype.render = function (renderer, camera) {
  _BaseSceneRenderCh18.call(this, renderer, camera);
  if (this.navGraph && this.debugNavGraph) {
    this.navGraph.renderDebug(renderer);
  }
  if (this.replayRecorder && this.debugReplayTrails) {
    this.replayRecorder.renderGhostTrail(renderer, 0, 2);
  }
};

// ============================================================================
// 19. 4D PROCEDURAL FRACTALS & HYPERSPACE DUNGEON GENERATOR (FW.HyperDungeon4D)
// ============================================================================

/**
 * Deterministic 32-bit seeded PRNG (Mulberry32) for reproducible 4D procedural generation.
 * @param {number} seed
 * @returns {function(): number} Uniform float in [0, 1)
 */
FW.createSeededRandom4D = function (seed) {
  var state = (seed !== undefined ? seed : 20261203) >>> 0;
  return function () {
    state = (state + 0x6D2B79F5) >>> 0;
    var t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * Procedural 4D Fractal Polytope Builders (4D Sierpinski Pentatope & 4D Menger Hyper-Sponge).
 * Generates native `FW.Polytope4D` instances with tetrahedral hyper-faces ready for WebGL slicing.
 * @namespace
 */
FW.FractalPolytope4D = {
  /**
   * Builds a recursive 4D Sierpinski Simplex (5-Cell / Pentatope) fractal polytope.
   * @param {number} [depth=2] Recursion depth (0..3 recommended)
   * @param {number} [scale=2.0] Outer bounding radius
   * @returns {FW.Polytope4D}
   */
  createSierpinskiPentatope: function (depth, scale) {
    var maxDepth = Math.max(0, Math.min(3, (depth !== undefined ? depth : 2) | 0));
    var s = scale !== undefined ? scale : 2.0;

    // Regular 5-cell vertices in R^4
    var r5 = 1.0 / Math.sqrt(10.0);
    var r4 = 1.0 / Math.sqrt(6.0);
    var r3 = 1.0 / Math.sqrt(3.0);
    var baseVerts = [
      new FW.Vector4( 1.0,  r3,  r4,  r5).multiplyScalar(s),
      new FW.Vector4(-1.0,  r3,  r4,  r5).multiplyScalar(s),
      new FW.Vector4( 0.0, -2.0 * r3, r4, r5).multiplyScalar(s),
      new FW.Vector4( 0.0,  0.0, -3.0 * r4, r5).multiplyScalar(s),
      new FW.Vector4( 0.0,  0.0,  0.0, -4.0 * r5).multiplyScalar(s)
    ];

    var vertices = [];
    var edges = [];
    var tetrahedra = [];

    var edgePairs = [
      [0, 1], [0, 2], [0, 3], [0, 4],
      [1, 2], [1, 3], [1, 4],
      [2, 3], [2, 4], [3, 4]
    ];
    var cellIndices = [
      [0, 1, 2, 3],
      [0, 1, 2, 4],
      [0, 1, 3, 4],
      [0, 2, 3, 4],
      [1, 2, 3, 4]
    ];

    function subdivide(v0, v1, v2, v3, v4, level) {
      if (level <= 0) {
        var baseIdx = vertices.length;
        vertices.push(v0, v1, v2, v3, v4);
        for (var e = 0; e < edgePairs.length; e++) {
          edges.push([baseIdx + edgePairs[e][0], baseIdx + edgePairs[e][1]]);
        }
        for (var c = 0; c < cellIndices.length; c++) {
          tetrahedra.push([
            baseIdx + cellIndices[c][0],
            baseIdx + cellIndices[c][1],
            baseIdx + cellIndices[c][2],
            baseIdx + cellIndices[c][3]
          ]);
        }
        return;
      }

      var pts = [v0, v1, v2, v3, v4];
      var nextLvl = level - 1;
      for (var corner = 0; corner < 5; corner++) {
        var anchor = pts[corner];
        var subPts = new Array(5);
        for (var k = 0; k < 5; k++) {
          if (k === corner) {
            subPts[k] = anchor.clone();
          } else {
            subPts[k] = anchor.clone().add(pts[k]).multiplyScalar(0.5);
          }
        }
        subdivide(subPts[0], subPts[1], subPts[2], subPts[3], subPts[4], nextLvl);
      }
    }

    subdivide(baseVerts[0], baseVerts[1], baseVerts[2], baseVerts[3], baseVerts[4], maxDepth);

    return new FW.Polytope4D({
      name: 'SierpinskiPentatope4D_D' + maxDepth,
      vertices: vertices,
      edges: edges,
      tetrahedra: tetrahedra
    });
  },

  /**
   * Builds a 4D Menger Hyper-Sponge where sub-tesseracts having >= 2 coordinates
   * in the center third (1) across (X, Y, Z, W) are carved out into hyperspace tunnels.
   * @param {number} [depth=1] Recursion depth (0..2 recommended)
   * @param {number} [size=2.4] Total edge length
   * @returns {FW.Polytope4D}
   */
  createMengerHyperSponge: function (depth, size) {
    var maxDepth = Math.max(0, Math.min(2, (depth !== undefined ? depth : 1) | 0));
    var totalSize = size !== undefined ? size : 2.4;

    var proto = FW.Polytope4D.createTesseract(1.0);
    var protoVerts = proto.vertices;
    var protoEdges = proto.edges;
    var protoTets = proto.tetrahedra;

    var vertices = [];
    var edges = [];
    var tetrahedra = [];

    function emitTesseract(cx, cy, cz, cw, halfExtent) {
      var baseIdx = vertices.length;
      for (var v = 0; v < protoVerts.length; v++) {
        var pv = protoVerts[v];
        vertices.push(new FW.Vector4(
          cx + pv.x * halfExtent,
          cy + pv.y * halfExtent,
          cz + pv.z * halfExtent,
          cw + pv.w * halfExtent
        ));
      }
      for (var e = 0; e < protoEdges.length; e++) {
        edges.push([baseIdx + protoEdges[e][0], baseIdx + protoEdges[e][1]]);
      }
      for (var t = 0; t < protoTets.length; t++) {
        tetrahedra.push([
          baseIdx + protoTets[t][0],
          baseIdx + protoTets[t][1],
          baseIdx + protoTets[t][2],
          baseIdx + protoTets[t][3]
        ]);
      }
    }

    function recurse(cx, cy, cz, cw, span, level) {
      if (level <= 0) {
        emitTesseract(cx, cy, cz, cw, span * 0.5);
        return;
      }
      var subSpan = span / 3.0;
      var nextLvl = level - 1;
      for (var ix = -1; ix <= 1; ix++) {
        var cX = ix === 0 ? 1 : 0;
        for (var iy = -1; iy <= 1; iy++) {
          var cY = iy === 0 ? 1 : 0;
          if (cX + cY >= 2) continue;
          for (var iz = -1; iz <= 1; iz++) {
            var cZ = iz === 0 ? 1 : 0;
            if (cX + cY + cZ >= 2) continue;
            for (var iw = -1; iw <= 1; iw++) {
              var cW = iw === 0 ? 1 : 0;
              if (cX + cY + cZ + cW >= 2) continue;
              recurse(
                cx + ix * subSpan,
                cy + iy * subSpan,
                cz + iz * subSpan,
                cw + iw * subSpan,
                subSpan,
                nextLvl
              );
            }
          }
        }
      }
    }

    recurse(0, 0, 0, 0, totalSize, maxDepth);

    return new FW.Polytope4D({
      name: 'MengerHyperSponge4D_D' + maxDepth,
      vertices: vertices,
      edges: edges,
      tetrahedra: tetrahedra
    });
  }
};

/**
 * Procedural 4D Hyperspace Dungeon Generator (`FW.HyperDungeon4D`).
 * Generates interconnected 4D rooms across `(X, Y, Z, W)` hyper-coordinates,
 * spatial corridors, W-dimensional portal links, static 4D wall colliders,
 * and an optional `FW.NavGraph4D` for 4D AI pathfinding.
 * @class
 * @param {Object} [options]
 */
FW.HyperDungeon4D = function HyperDungeon4D(options) {
  var opts = options || {};
  this.seed = opts.seed !== undefined ? opts.seed : 77742;
  this.roomCount = opts.roomCount !== undefined ? Math.max(2, opts.roomCount | 0) : 10;
  this.gridSpanXZ = opts.gridSpanXZ !== undefined ? opts.gridSpanXZ : 28.0;
  this.gridSpanW = opts.gridSpanW !== undefined ? opts.gridSpanW : 8.0;
  this.minRoomSize = opts.minRoomSize !== undefined ? opts.minRoomSize : 3.2;
  this.maxRoomSize = opts.maxRoomSize !== undefined ? opts.maxRoomSize : 5.6;
  this.roomHeight = opts.roomHeight !== undefined ? opts.roomHeight : 3.4;
  this.roomWThickness = opts.roomWThickness !== undefined ? opts.roomWThickness : 2.2;
  this.portalProbability = opts.portalProbability !== undefined ? opts.portalProbability : 0.45;

  this.rooms = [];
  this.corridors = [];
  this.entities = [];
  this.portals = [];
  this.spawnPoint = new FW.Vector4(0, 0, 0, 0);
  this.goalPoint = new FW.Vector4(0, 0, 0, 0);
};

/**
 * Generates a complete 4D dungeon layout and populates `scene` (if provided).
 * @param {FW.Scene4D} [scene]
 * @returns {FW.HyperDungeon4D}
 */
FW.HyperDungeon4D.prototype.generate = function (scene) {
  var rand = FW.createSeededRandom4D(this.seed);
  this.rooms.length = 0;
  this.corridors.length = 0;
  this.entities.length = 0;
  this.portals.length = 0;

  var halfXZ = this.gridSpanXZ * 0.5;
  var halfW = this.gridSpanW * 0.5;

  var roomMat = new FW.Material4D({
    baseColor: [0.22, 0.48, 0.72],
    coolColor: [0.14, 0.32, 0.92],
    warmColor: [0.92, 0.36, 0.52],
    rimColor: [0.55, 0.95, 1.0],
    wRange: this.roomWThickness * 1.25,
    opacity: 0.78,
    ambient: 0.32
  });

  var pillarMat = new FW.Material4D({
    baseColor: [0.75, 0.55, 0.28],
    coolColor: [0.25, 0.75, 0.95],
    warmColor: [0.98, 0.42, 0.25],
    rimColor: [1.0, 0.9, 0.55],
    wRange: 2.0,
    opacity: 0.92,
    ambient: 0.35
  });

  // 1) Carve non-overlapping 4D HyperRooms in (X, Y, Z, W)
  var attempts = 0;
  var maxAttempts = this.roomCount * 25;
  while (this.rooms.length < this.roomCount && attempts < maxAttempts) {
    attempts++;
    var sx = this.minRoomSize + rand() * (this.maxRoomSize - this.minRoomSize);
    var sz = this.minRoomSize + rand() * (this.maxRoomSize - this.minRoomSize);
    var sy = this.roomHeight;
    var sw = this.roomWThickness;

    var cx = this.rooms.length === 0 ? 0.0 : (rand() * 2.0 - 1.0) * halfXZ;
    var cz = this.rooms.length === 0 ? 0.0 : (rand() * 2.0 - 1.0) * halfXZ;
    var cw = this.rooms.length === 0 ? 0.0 : (rand() * 2.0 - 1.0) * halfW;
    var cy = 0.0;

    var overlap = false;
    for (var i = 0; i < this.rooms.length; i++) {
      var r = this.rooms[i];
      if (Math.abs(cx - r.center.x) < (sx + r.size.x) * 0.62 &&
          Math.abs(cz - r.center.z) < (sz + r.size.z) * 0.62 &&
          Math.abs(cw - r.center.w) < (sw + r.size.w) * 0.65) {
        overlap = true;
        break;
      }
    }
    if (overlap) continue;

    var room = {
      id: this.rooms.length,
      center: new FW.Vector4(cx, cy, cz, cw),
      size: new FW.Vector4(sx, sy, sz, sw),
      connected: []
    };
    this.rooms.push(room);

    // Floor slab entity in 4D
    var floorMesh = FW.Polytope4D.createHyperBox(sx * 0.5, 0.2, sz * 0.5, sw * 0.5);
    var floorEnt = new FW.Entity4D({
      name: 'RoomFloor_' + room.id,
      mesh: floorMesh,
      material: roomMat,
      position: new FW.Vector4(cx, cy - sy * 0.5 - 0.2, cz, cw),
      collider: new FW.Collider4D({
        type: 'aabb4d',
        halfExtents: new FW.Vector4(sx * 0.5, 0.2, sz * 0.5, sw * 0.5),
        isStatic: true
      })
    });
    this.entities.push(floorEnt);

    // Decorative 4D fractal pillar in larger rooms
    if (room.id > 0 && rand() < 0.45) {
      var pillarMesh = rand() < 0.5
        ? FW.FractalPolytope4D.createSierpinskiPentatope(1, 0.75)
        : FW.Polytope4D.create16Cell(0.85);
      var pillarEnt = new FW.Entity4D({
        name: 'HyperPillar_' + room.id,
        mesh: pillarMesh,
        material: pillarMat,
        position: new FW.Vector4(cx, cy - sy * 0.5 + 0.85, cz, cw),
        collider: new FW.Collider4D({
          type: 'hypersphere',
          radius: 0.75,
          isStatic: true
        })
      });
      this.entities.push(pillarEnt);
    }
  }

  // 2) Build Minimum Spanning Tree across 4D Euclidean distance so every room is reachable
  var count = this.rooms.length;
  if (count > 0) {
    this.spawnPoint.copy(this.rooms[0].center);
    this.goalPoint.copy(this.rooms[count - 1].center);
  }

  var visited = new Uint8Array(count);
  visited[0] = 1;
  var connectedCount = 1;

  while (connectedCount < count) {
    var bestA = -1;
    var bestB = -1;
    var bestDist = Infinity;

    for (var a = 0; a < count; a++) {
      if (!visited[a]) continue;
      for (var b = 0; b < count; b++) {
        if (visited[b]) continue;
        var d = this.rooms[a].center.distanceTo(this.rooms[b].center);
        if (d < bestDist) {
          bestDist = d;
          bestA = a;
          bestB = b;
        }
      }
    }

    if (bestA === -1 || bestB === -1) break;
    visited[bestB] = 1;
    connectedCount++;
    this._linkRooms(this.rooms[bestA], this.rooms[bestB], rand, roomMat, scene);
  }

  // 3) Add extra loop corridors or 4D wormhole portals for non-linear exploration
  for (var idx = 0; idx < count; idx++) {
    if (rand() < this.portalProbability && count >= 3) {
      var targetIdx = (idx + 2 + ((rand() * (count - 2)) | 0)) % count;
      if (targetIdx !== idx && this.rooms[idx].connected.indexOf(targetIdx) === -1) {
        this._linkRooms(this.rooms[idx], this.rooms[targetIdx], rand, roomMat, scene, true);
      }
    }
  }

  // Register generated entities into Scene4D
  if (scene) {
    for (var eIdx = 0; eIdx < this.entities.length; eIdx++) {
      scene.addObject(this.entities[eIdx]);
    }
    if (scene.navGraph) {
      this.populateNavGraph(scene.navGraph);
    }
  }

  return this;
};

FW.HyperDungeon4D.prototype._linkRooms = function (roomA, roomB, rand, mat, scene, forcePortal) {
  roomA.connected.push(roomB.id);
  roomB.connected.push(roomA.id);

  var dw = Math.abs(roomB.center.w - roomA.center.w);
  var usePortal = forcePortal || (dw > 2.4 && rand() < 0.65);

  if (usePortal) {
    var portalSys = scene ? scene.enablePortals() : null;
    var pAOpts = {
      name: 'DungeonPortal_' + roomA.id + '_to_' + roomB.id,
      position: new FW.Vector4(roomA.center.x, roomA.center.y - roomA.size.y * 0.5 + 1.25, roomA.center.z, roomA.center.w),
      radius: 1.15,
      wThickness: 1.2
    };
    var pBOpts = {
      name: 'DungeonPortal_' + roomB.id + '_to_' + roomA.id,
      position: new FW.Vector4(roomB.center.x, roomB.center.y - roomB.size.y * 0.5 + 1.25, roomB.center.z, roomB.center.w),
      radius: 1.15,
      wThickness: 1.2
    };

    var pair = portalSys
      ? portalSys.createPair(pAOpts, pBOpts, true)
      : [new FW.Portal4D(pAOpts), new FW.Portal4D(pBOpts)];
    if (!portalSys) pair[0].linkTo(pair[1], true);

    this.portals.push(pair[0], pair[1]);
    this.corridors.push({ from: roomA.id, to: roomB.id, type: 'portal' });
    return;
  }

  // Spatial + W-sloped hyper-bridge corridor between room centers
  var mid = roomA.center.clone().add(roomB.center).multiplyScalar(0.5);
  var diff = roomB.center.clone().sub(roomA.center);
  var distXZ = Math.hypot(diff.x, diff.z) || 0.1;
  var yaw = Math.atan2(diff.x, diff.z);

  var bridgeMesh = FW.Polytope4D.createHyperBox(0.85, 0.16, distXZ * 0.5, Math.max(1.2, dw * 0.55));
  var bridgeEnt = new FW.Entity4D({
    name: 'Corridor_' + roomA.id + '_' + roomB.id,
    mesh: bridgeMesh,
    material: mat,
    position: new FW.Vector4(mid.x, mid.y - roomA.size.y * 0.5 - 0.18, mid.z, mid.w),
    collider: new FW.Collider4D({
      type: 'obb4d',
      halfExtents: new FW.Vector4(0.85, 0.16, distXZ * 0.5, Math.max(1.2, dw * 0.55)),
      isStatic: true
    })
  });
  bridgeEnt.transform.rotateXZ(yaw);
  this.entities.push(bridgeEnt);
  this.corridors.push({ from: roomA.id, to: roomB.id, type: 'bridge' });
};

/**
 * Populates a `FW.NavGraph4D` with room waypoints, corridor links, and portal edges.
 * @param {FW.NavGraph4D} navGraph
 * @returns {FW.NavGraph4D}
 */
FW.HyperDungeon4D.prototype.populateNavGraph = function (navGraph) {
  if (!navGraph) return null;
  navGraph.clear();
  var nodeIds = new Int32Array(this.rooms.length);

  for (var i = 0; i < this.rooms.length; i++) {
    var r = this.rooms[i];
    var p = new FW.Vector4(r.center.x, r.center.y - r.size.y * 0.5 + 0.5, r.center.z, r.center.w);
    nodeIds[i] = navGraph.addNode(p, { walkable: true, tag: 'room_' + r.id }).id;
  }

  for (var c = 0; c < this.corridors.length; c++) {
    var cor = this.corridors[c];
    var flag = cor.type === 'portal' ? 1 : 0;
    var cost = cor.type === 'portal' ? 0.3 : undefined;
    navGraph.connect(nodeIds[cor.from], nodeIds[cor.to], true, cost, flag);
  }
  return navGraph;
};


// ============================================================================
// 20. 4D MULTIPLAYER SYNC & DELTA BINARY PROTOCOL (FW.NetSync4D)
// ============================================================================

/**
 * Zero-GC Binary Delta Packet Encoder/Decoder for 4D Multiplayer State Synchronization.
 * Quantizes 4D positions `(X, Y, Z, W)`, 4D velocities `(VX, VY, VZ, VW)`, and primary
 * 4D rotation angles into compact 26-byte per-entity binary payloads (`ArrayBuffer`).
 * @class
 * @param {Object} [options]
 */
FW.DeltaPacket4D = function DeltaPacket4D(options) {
  var opts = options || {};
  this.maxEntities = opts.maxEntities !== undefined ? Math.max(1, opts.maxEntities | 0) : 64;
  this.posScale = opts.posScale !== undefined ? opts.posScale : 256.0; // +/- 127.99 units @ ~3.9mm precision
  this.velScale = opts.velScale !== undefined ? opts.velScale : 512.0; // +/- 63.99 u/s @ ~1.9mm/s precision

  // Header: 12 bytes (magic:u16, seq:u16, tick:u32, count:u16, flags:u16)
  // Entity record: 26 bytes:
  //   netId:u16 (2), mask:u8 (1), flags:u8 (1),
  //   px:i16, py:i16, pz:i16, pw:i16 (8),
  //   vx:i16, vy:i16, vz:i16, vw:i16 (8),
  //   rotXZ:i16, rotXW:i16, rotZW:i16 (6)
  this.headerBytes = 12;
  this.recordBytes = 26;
  this._scratchBuffer = new ArrayBuffer(this.headerBytes + this.maxEntities * this.recordBytes);
  this._scratchView = new DataView(this._scratchBuffer);
};

FW.DeltaPacket4D.MAGIC = 0x4E34; // 'N4'

FW.DeltaPacket4D.prototype._clampI16 = function (v) {
  var r = Math.round(v);
  return r > 32767 ? 32767 : (r < -32768 ? -32768 : r);
};

/**
 * Encodes an array of network-tracked 4D entities into a compact binary slice (`ArrayBuffer`).
 * @param {Array<Object>} records Array of `{ netId, entity, rotXZ, rotXW, rotZW, dirty }`
 * @param {number} sequence
 * @param {number} serverTick
 * @returns {ArrayBuffer}
 */
FW.DeltaPacket4D.prototype.encode = function (records, sequence, serverTick) {
  var view = this._scratchView;
  var count = Math.min(this.maxEntities, records.length);
  var written = 0;

  var pScale = this.posScale;
  var vScale = this.velScale;

  for (var i = 0; i < count; i++) {
    var rec = records[i];
    if (!rec || !rec.entity || rec.dirty === false) continue;

    var ent = rec.entity;
    var off = this.headerBytes + written * this.recordBytes;

    view.setUint16(off, rec.netId & 0xFFFF, true);
    view.setUint8(off + 2, 0x07); // pos + vel + rot bitmask
    view.setUint8(off + 3, ent.visible !== false ? 1 : 0);

    var pos = ent.position;
    view.setInt16(off + 4, this._clampI16((pos ? pos.x : 0) * pScale), true);
    view.setInt16(off + 6, this._clampI16((pos ? pos.y : 0) * pScale), true);
    view.setInt16(off + 8, this._clampI16((pos ? pos.z : 0) * pScale), true);
    view.setInt16(off + 10, this._clampI16((pos ? pos.w : 0) * pScale), true);

    var vel = ent.velocity;
    view.setInt16(off + 12, this._clampI16((vel ? vel.x : 0) * vScale), true);
    view.setInt16(off + 14, this._clampI16((vel ? vel.y : 0) * vScale), true);
    view.setInt16(off + 16, this._clampI16((vel ? vel.z : 0) * vScale), true);
    view.setInt16(off + 18, this._clampI16((vel ? vel.w : 0) * vScale), true);

    var angleScale = 10430.378; // 32767 / PI
    view.setInt16(off + 20, this._clampI16((rec.rotXZ || 0) * angleScale), true);
    view.setInt16(off + 22, this._clampI16((rec.rotXW || 0) * angleScale), true);
    view.setInt16(off + 24, this._clampI16((rec.rotZW || 0) * angleScale), true);

    written++;
  }

  view.setUint16(0, FW.DeltaPacket4D.MAGIC, true);
  view.setUint16(2, sequence & 0xFFFF, true);
  view.setUint32(4, serverTick >>> 0, true);
  view.setUint16(8, written, true);
  view.setUint16(10, 0, true);

  return this._scratchBuffer.slice(0, this.headerBytes + written * this.recordBytes);
};

/**
 * Decodes a binary `ArrayBuffer` into `outStates` without per-packet object churn when `outStates` is reused.
 * @param {ArrayBuffer} arrayBuffer
 * @param {Array<Object>} [outStates]
 * @returns {{ sequence:number, serverTick:number, count:number, states:Array<Object> }|null}
 */
FW.DeltaPacket4D.prototype.decode = function (arrayBuffer, outStates) {
  if (!arrayBuffer || arrayBuffer.byteLength < this.headerBytes) return null;
  var view = new DataView(arrayBuffer);
  if (view.getUint16(0, true) !== FW.DeltaPacket4D.MAGIC) return null;

  var sequence = view.getUint16(2, true);
  var serverTick = view.getUint32(4, true);
  var count = view.getUint16(8, true);
  var maxPossible = ((arrayBuffer.byteLength - this.headerBytes) / this.recordBytes) | 0;
  if (count > maxPossible) count = maxPossible;

  var list = outStates || [];
  while (list.length < count) {
    list.push({
      netId: 0,
      visible: true,
      position: new FW.Vector4(),
      velocity: new FW.Vector4(),
      rotXZ: 0,
      rotXW: 0,
      rotZW: 0
    });
  }
  list.length = count;

  var invPos = 1.0 / this.posScale;
  var invVel = 1.0 / this.velScale;
  var invAngle = Math.PI / 32767.0;

  for (var i = 0; i < count; i++) {
    var off = this.headerBytes + i * this.recordBytes;
    var st = list[i];
    st.netId = view.getUint16(off, true);
    st.visible = (view.getUint8(off + 3) & 1) !== 0;

    st.position.set(
      view.getInt16(off + 4, true) * invPos,
      view.getInt16(off + 6, true) * invPos,
      view.getInt16(off + 8, true) * invPos,
      view.getInt16(off + 10, true) * invPos
    );
    st.velocity.set(
      view.getInt16(off + 12, true) * invVel,
      view.getInt16(off + 14, true) * invVel,
      view.getInt16(off + 16, true) * invVel,
      view.getInt16(off + 18, true) * invVel
    );
    st.rotXZ = view.getInt16(off + 20, true) * invAngle;
    st.rotXW = view.getInt16(off + 22, true) * invAngle;
    st.rotZW = view.getInt16(off + 24, true) * invAngle;
  }

  return {
    sequence: sequence,
    serverTick: serverTick,
    count: count,
    states: list
  };
};

/**
 * 4D Multiplayer State Synchronizer with delta-change filtering, 4D dead-reckoning prediction,
 * and smooth W-hyperplane entity interpolation (Zero-GC during frame updates).
 * @class
 * @param {Object} [options]
 */
FW.NetSync4D = function NetSync4D(options) {
  var opts = options || {};
  this.sendRate = opts.sendRate !== undefined ? opts.sendRate : 20; // Hz
  this.positionThreshold = opts.positionThreshold !== undefined ? opts.positionThreshold : 0.005;
  this.interpolationRate = opts.interpolationRate !== undefined ? opts.interpolationRate : 14.0;
  this.maxExtrapolationTime = opts.maxExtrapolationTime !== undefined ? opts.maxExtrapolationTime : 0.25;
  this.transportSend = typeof opts.transportSend === 'function' ? opts.transportSend : null;

  this.codec = new FW.DeltaPacket4D(opts);
  this._records = [];
  this._recordById = Object.create(null);
  this._decodedStates = [];
  this._sendTimer = 0.0;
  this._sequence = 0;
  this._tick = 0;
  this._lastRemoteSeq = -1;
};

FW.EventEmitter.mixin(FW.NetSync4D);

/**
 * Registers a local or remote `Entity4D` for 4D network synchronization.
 * @param {number} netId Unique 16-bit network entity identifier
 * @param {FW.Entity4D} entity
 * @param {boolean} [isLocalAuthority=true]
 * @returns {Object} Network binding record
 */
FW.NetSync4D.prototype.registerEntity = function (netId, entity, isLocalAuthority) {
  var id = netId & 0xFFFF;
  var rec = {
    netId: id,
    entity: entity,
    isLocal: isLocalAuthority !== undefined ? !!isLocalAuthority : true,
    dirty: true,
    rotXZ: 0,
    rotXW: 0,
    rotZW: 0,
    lastSentPos: entity && entity.position ? entity.position.clone() : new FW.Vector4(),
    targetPos: entity && entity.position ? entity.position.clone() : new FW.Vector4(),
    targetVel: entity && entity.velocity ? entity.velocity.clone() : new FW.Vector4(),
    targetRotXZ: 0,
    targetRotXW: 0,
    targetRotZW: 0,
    timeSincePacket: 0.0
  };
  this._records.push(rec);
  this._recordById[id] = rec;
  return rec;
};

FW.NetSync4D.prototype.unregisterEntity = function (netId) {
  var id = netId & 0xFFFF;
  var rec = this._recordById[id];
  if (!rec) return;
  delete this._recordById[id];
  var idx = this._records.indexOf(rec);
  if (idx !== -1) this._records.splice(idx, 1);
};

/**
 * Ingests an incoming binary `ArrayBuffer` packet from WebSocket / WebRTC DataChannel (Zero-GC).
 * @param {ArrayBuffer} arrayBuffer
 * @returns {boolean} True if packet was newer and applied
 */
FW.NetSync4D.prototype.receivePacket = function (arrayBuffer) {
  var decoded = this.codec.decode(arrayBuffer, this._decodedStates);
  if (!decoded) return false;

  // Handle 16-bit sequence wrap-around
  if (this._lastRemoteSeq !== -1) {
    var diff = (decoded.sequence - this._lastRemoteSeq + 65536) & 0xFFFF;
    if (diff === 0 || diff > 32768) return false;
  }
  this._lastRemoteSeq = decoded.sequence;

  for (var i = 0; i < decoded.count; i++) {
    var st = decoded.states[i];
    var rec = this._recordById[st.netId];
    if (!rec) {
      this.emit('unknownEntity', st);
      continue;
    }
    if (rec.isLocal) continue;

    rec.targetPos.copy(st.position);
    rec.targetVel.copy(st.velocity);
    rec.targetRotXZ = st.rotXZ;
    rec.targetRotXW = st.rotXW;
    rec.targetRotZW = st.rotZW;
    rec.timeSincePacket = 0.0;
    if (rec.entity) {
      rec.entity.visible = st.visible;
    }
  }
  this.emit('packetApplied', decoded);
  return true;
};

/**
 * Steps local delta-packet transmission and remote 4D dead-reckoning interpolation (Zero-GC).
 * @param {number} dt
 */
FW.NetSync4D.prototype.update = function (dt) {
  this._tick++;
  var threshSq = this.positionThreshold * this.positionThreshold;

  // 1) Interpolate & dead-reckon remote 4D entities across (X, Y, Z, W)
  var blend = Math.min(1.0, this.interpolationRate * dt);
  for (var i = 0; i < this._records.length; i++) {
    var rec = this._records[i];
    var ent = rec.entity;
    if (!ent || !ent.position) continue;

    if (rec.isLocal) {
      rec.dirty = ent.position.distanceToSquared(rec.lastSentPos) >= threshSq;
    } else {
      rec.timeSincePacket += dt;
      if (rec.timeSincePacket <= this.maxExtrapolationTime) {
        rec.targetPos.addScaledVector(rec.targetVel, dt);
      }
      ent.position.lerp(rec.targetPos, blend);
      if (ent.velocity) ent.velocity.copy(rec.targetVel);
      if (ent.transform) {
        ent.transform.position.copy(ent.position);
      }
    }
  }

  // 2) Flush local dirty 4D entities at configured sendRate
  var interval = 1.0 / Math.max(1, this.sendRate);
  this._sendTimer += dt;
  if (this._sendTimer >= interval) {
    this._sendTimer %= interval;
    var hasDirty = false;
    for (var j = 0; j < this._records.length; j++) {
      if (this._records[j].isLocal && this._records[j].dirty) {
        hasDirty = true;
        break;
      }
    }
    if (hasDirty) {
      this._sequence = (this._sequence + 1) & 0xFFFF;
      var packet = this.codec.encode(this._records, this._sequence, this._tick);
      for (var k = 0; k < this._records.length; k++) {
        var r = this._records[k];
        if (r.isLocal && r.dirty && r.entity && r.entity.position) {
          r.lastSentPos.copy(r.entity.position);
          r.dirty = false;
        }
      }
      if (this.transportSend) {
        this.transportSend(packet);
      }
      this.emit('packetReady', packet, this._sequence);
    }
  }
};

// Integrate NetSync4D into Scene4D
FW.Scene4D.prototype.enableNetSync = function (options) {
  if (!this.netSync) this.netSync = new FW.NetSync4D(options);
  return this.netSync;
};

var _BaseSceneUpdateCh20 = FW.Scene4D.prototype.update;
FW.Scene4D.prototype.update = function (dt) {
  _BaseSceneUpdateCh20.call(this, dt);
  if (this.netSync) {
    this.netSync.update(dt);
  }
};

// ============================================================================
// SCENE4D LIFECYCLE BRIDGE FOR CHAPTERS 14-20
// ============================================================================

var _OrigSceneOnUpdate = FW.Scene4D.prototype.onUpdate;
FW.Scene4D.prototype.onUpdate = function (dt, game) {
  this.activeCamera = this.camera;
  _OrigSceneOnUpdate.call(this, dt, game);
  if (typeof this.update === 'function') {
    this.update(dt);
  }
};

var _OrigSceneOnRender = FW.Scene4D.prototype.onRender;
FW.Scene4D.prototype.onRender = function (renderer) {
  this.activeCamera = this.camera;
  _OrigSceneOnRender.call(this, renderer);
  if (typeof this.render === 'function') {
    this.render(renderer, this.camera);
  }
  if (renderer && typeof renderer.flushDebugLines4D === 'function') {
    renderer.flushDebugLines4D(this.camera);
  }
};

// ============================================================================
// 21. 4D HYPER-VEHICLE PHYSICS & 4D VORONOI POLYTOPE FRACTURE (ZERO-GC)
// ============================================================================

/**
 * 4D Raycast Hyper-Vehicle Controller (`FW.HyperVehicle4D`).
 * Integrates multi-wheel 4D raycast suspension along `-Y` against `HyperTerrain4D` and `Physics4D`
 * colliders, 3D XZ propulsion/steering, and 4th-dimensional W-axis phase drive (`driveW`) plus
 * XW / ZW hyperplane steering. Designed with pre-allocated scratch buffers (Zero-GC).
 * @class
 * @param {FW.Entity4D} chassisEntity
 * @param {Object} [options]
 */
FW.HyperVehicle4D = function HyperVehicle4D(chassisEntity, options) {
  var opts = options || {};
  this.entity = chassisEntity;
  this.mass = opts.mass !== undefined ? opts.mass : 1200.0;
  this.maxEngineForce = opts.maxEngineForce !== undefined ? opts.maxEngineForce : 9500.0;
  this.maxBrakeForce = opts.maxBrakeForce !== undefined ? opts.maxBrakeForce : 14000.0;
  this.maxWDriveForce = opts.maxWDriveForce !== undefined ? opts.maxWDriveForce : 7800.0;
  this.maxSteerAngle = opts.maxSteerAngle !== undefined ? opts.maxSteerAngle : 0.48;
  this.maxHyperSteerRate = opts.maxHyperSteerRate !== undefined ? opts.maxHyperSteerRate : 1.65;
  this.lateralGrip = opts.lateralGrip !== undefined ? opts.lateralGrip : 7.5;
  this.wGrip = opts.wGrip !== undefined ? opts.wGrip : 5.5;
  this.linearDamping = opts.linearDamping !== undefined ? opts.linearDamping : 0.18;
  this.angularDamping = opts.angularDamping !== undefined ? opts.angularDamping : 3.2;
  this.autoStabilizeRollPitch = opts.autoStabilizeRollPitch !== undefined ? !!opts.autoStabilizeRollPitch : true;
  this.stabilizeStrength = opts.stabilizeStrength !== undefined ? opts.stabilizeStrength : 18.0;

  // Control inputs (-1 .. +1)
  this.throttle = 0.0;
  this.brake = 0.0;
  this.steerXZ = 0.0;
  this.wThrottle = 0.0;
  this.steerXW = 0.0;
  this.steerZW = 0.0;

  // Vehicle angular velocity across 6 orthogonal 4D rotation planes
  this.angularVelocity = new FW.Euler4D(0, 0, 0, 0, 0, 0);
  this.groundedWheelCount = 0;

  // Wheel definitions (Zero-GC pre-allocated state per wheel)
  this.wheels = [];
  var defaultWheels = opts.wheels || [
    { localPos: new FW.Vector4(-0.95, -0.35, -1.45, 0), isSteerable: true,  isPowered: true,  isWPowered: true },
    { localPos: new FW.Vector4( 0.95, -0.35, -1.45, 0), isSteerable: true,  isPowered: true,  isWPowered: true },
    { localPos: new FW.Vector4(-0.95, -0.35,  1.45, 0), isSteerable: false, isPowered: true,  isWPowered: true },
    { localPos: new FW.Vector4( 0.95, -0.35,  1.45, 0), isSteerable: false, isPowered: true,  isWPowered: true }
  ];

  var defaultRestLen = opts.suspensionRestLength !== undefined ? opts.suspensionRestLength : 0.55;
  var defaultRadius = opts.wheelRadius !== undefined ? opts.wheelRadius : 0.38;
  var defaultStiff = opts.stiffness !== undefined ? opts.stiffness : 32000.0;
  var defaultDamp = opts.damping !== undefined ? opts.damping : 4200.0;

  for (var i = 0; i < defaultWheels.length; i++) {
    this.addWheel(defaultWheels[i], defaultRestLen, defaultRadius, defaultStiff, defaultDamp);
  }

  // Zero-GC scratch vectors and matrices
  this._scratchOrigin = new FW.Vector4();
  this._scratchDownDir = new FW.Vector4();
  this._scratchArm = new FW.Vector4();
  this._scratchVelAtWheel = new FW.Vector4();
  this._scratchForce = new FW.Vector4();
  this._scratchTorque = new FW.Euler4D();
  this._scratchSurface = { height: 0, normal: new FW.Vector4(0, 1, 0, 0), deltaW: 0 };
  this._localForward = new FW.Vector4(0, 0, -1, 0);
  this._localRight = new FW.Vector4(1, 0, 0, 0);
  this._localUp = new FW.Vector4(0, 1, 0, 0);
  this._localAna = new FW.Vector4(0, 0, 0, 1);
  this._worldForward = new FW.Vector4();
  this._worldRight = new FW.Vector4();
  this._worldUp = new FW.Vector4();
  this._worldAna = new FW.Vector4();
  this._rayOriginWorld = new FW.Vector4();
  this._rayDirWorld = new FW.Vector4();
  this._localHitNormal = new FW.Vector4();
};

/**
 * Adds a 4D suspension wheel to the vehicle.
 * @param {Object} cfg
 * @param {number} [defRestLen=0.55]
 * @param {number} [defRadius=0.38]
 * @param {number} [defStiff=32000]
 * @param {number} [defDamp=4200]
 * @returns {Object} Wheel state object
 */
FW.HyperVehicle4D.prototype.addWheel = function (cfg, defRestLen, defRadius, defStiff, defDamp) {
  var w = {
    localPos: cfg.localPos ? cfg.localPos.clone() : new FW.Vector4(0, -0.35, 0, 0),
    restLength: cfg.restLength !== undefined ? cfg.restLength : (defRestLen !== undefined ? defRestLen : 0.55),
    radius: cfg.radius !== undefined ? cfg.radius : (defRadius !== undefined ? defRadius : 0.38),
    stiffness: cfg.stiffness !== undefined ? cfg.stiffness : (defStiff !== undefined ? defStiff : 32000.0),
    damping: cfg.damping !== undefined ? cfg.damping : (defDamp !== undefined ? defDamp : 4200.0),
    isSteerable: !!cfg.isSteerable,
    isPowered: cfg.isPowered !== undefined ? !!cfg.isPowered : true,
    isWPowered: cfg.isWPowered !== undefined ? !!cfg.isWPowered : true,
    visualEntity: cfg.visualEntity || null,
    // Runtime state updated in place (Zero-GC)
    compression: 0.0,
    prevCompression: 0.0,
    suspensionForce: 0.0,
    isGrounded: false,
    steerAngle: 0.0,
    spinAngle: 0.0,
    wPhaseAngle: 0.0,
    contactPoint: new FW.Vector4(),
    contactNormal: new FW.Vector4(0, 1, 0, 0)
  };
  this.wheels.push(w);
  return w;
};

/**
 * Sets standard XZ throttle, braking, and XZ steering inputs.
 * @param {number} throttle [-1..1]
 * @param {number} steerXZ [-1..1]
 * @param {number} [brake=0] [0..1]
 */
FW.HyperVehicle4D.prototype.accelerate = function (throttle, steerXZ, brake) {
  if (throttle !== undefined) this.throttle = Math.max(-1, Math.min(1, throttle));
  if (steerXZ !== undefined) this.steerXZ = Math.max(-1, Math.min(1, steerXZ));
  if (brake !== undefined) this.brake = Math.max(0, Math.min(1, brake));
};

/**
 * Sets 4th-dimensional W-axis phase drive thrust and XW / ZW hyperplane steering inputs.
 * @param {number} wThrottle [-1..1] W-axis propulsion
 * @param {number} [steerXW=0] [-1..1] XW hyperplane angular steering
 * @param {number} [steerZW=0] [-1..1] ZW hyperplane angular steering
 */
FW.HyperVehicle4D.prototype.driveW = function (wThrottle, steerXW, steerZW) {
  if (wThrottle !== undefined) this.wThrottle = Math.max(-1, Math.min(1, wThrottle));
  if (steerXW !== undefined) this.steerXW = Math.max(-1, Math.min(1, steerXW));
  if (steerZW !== undefined) this.steerZW = Math.max(-1, Math.min(1, steerZW));
};

/**
 * Evaluates downward `-Y` 4D suspension raycast against `HyperTerrain4D` and `Physics4D` static colliders (Zero-GC).
 * @private
 */
FW.HyperVehicle4D.prototype._castWheelRay4D = function (worldOrigin, worldDown, rayLength, terrain, physics, entities) {
  var bestDist = Infinity;
  var hit = false;
  var nx = 0, ny = 1, nz = 0, nw = 0;

  // 1) Check continuous 4D terrain surface y = f(x, z, w)
  if (terrain && typeof terrain.getHeightAt === 'function') {
    var halfW = terrain.width * 0.5;
    var halfD = terrain.depth * 0.5;
    if (worldOrigin.x >= terrain.position.x - halfW && worldOrigin.x <= terrain.position.x + halfW &&
        worldOrigin.z >= terrain.position.z - halfD && worldOrigin.z <= terrain.position.z + halfD) {
      var surf = terrain.sampleSurface4D(worldOrigin.x, worldOrigin.z, worldOrigin.w, this._scratchSurface);
      var downY = worldDown.y < -0.1 ? worldDown.y : -1.0;
      var tTerrain = (surf.height - worldOrigin.y) / downY;
      if (tTerrain >= -0.25 && tTerrain <= rayLength && tTerrain < bestDist) {
        bestDist = Math.max(0, tTerrain);
        hit = true;
        nx = surf.normal.x;
        ny = surf.normal.y;
        nz = surf.normal.z;
        nw = surf.normal.w;
      }
    }
  }

  // 2) Check static 4D entity colliders in the scene (aabb4d, obb4d, hypersphere)
  if (entities && entities.length > 0) {
    var ox = worldOrigin.x, oy = worldOrigin.y, oz = worldOrigin.z, ow = worldOrigin.w;
    var dx = worldDown.x, dy = worldDown.y, dz = worldDown.z, dw = worldDown.w;

    for (var i = 0; i < entities.length; i++) {
      var ent = entities[i];
      if (!ent || ent === this.entity || ent.isHyperTerrain4D || !ent.collider || ent.collider.isTrigger) continue;
      if (!ent.collider.isStatic) continue;

      var col = ent.collider;
      var px = ent.position.x, py = ent.position.y, pz = ent.position.z, pw = ent.position.w;

      if (col.type === 'hypersphere') {
        var mx = ox - px, my = oy - py, mz = oz - pz, mw = ow - pw;
        var b = mx * dx + my * dy + mz * dz + mw * dw;
        var c = (mx * mx + my * my + mz * mz + mw * mw) - col.radius * col.radius;
        var disc = b * b - c;
        if (disc < 0) continue;
        var tSph = -b - Math.sqrt(disc);
        if (tSph >= 0 && tSph <= rayLength && tSph < bestDist) {
          bestDist = tSph;
          hit = true;
          var hx = ox + dx * tSph - px, hy = oy + dy * tSph - py, hz = oz + dz * tSph - pz, hw = ow + dw * tSph - pw;
          var hLen = Math.sqrt(hx * hx + hy * hy + hz * hz + hw * hw) || 1;
          nx = hx / hLen; ny = hy / hLen; nz = hz / hLen; nw = hw / hLen;
        }
      } else if (col.type === 'aabb4d' || col.type === 'obb4d') {
        var he = col.halfExtents;
        var isOBB = col.type === 'obb4d';
        var rox, roy, roz, row, rdx, rdy, rdz, rdw;
        var rMat = isOBB ? ent.getRotationMatrix() : null;

        if (isOBB) {
          this._rayOriginWorld.set(ox - px, oy - py, oz - pz, ow - pw);
          rMat.transformVector4Transposed(this._rayOriginWorld, this._scratchOrigin);
          this._rayDirWorld.set(dx, dy, dz, dw);
          rMat.transformVector4Transposed(this._rayDirWorld, this._scratchDownDir);
          rox = this._scratchOrigin.x; roy = this._scratchOrigin.y; roz = this._scratchOrigin.z; row = this._scratchOrigin.w;
          rdx = this._scratchDownDir.x; rdy = this._scratchDownDir.y; rdz = this._scratchDownDir.z; rdw = this._scratchDownDir.w;
        } else {
          rox = ox - px; roy = oy - py; roz = oz - pz; row = ow - pw;
          rdx = dx; rdy = dy; rdz = dz; rdw = dw;
        }

        var tMin = 0.0, tMax = Math.min(rayLength, bestDist);
        var hitAx = -1, hitSgn = 0, miss = false;

        if (Math.abs(rdx) < FW.EPSILON) { if (rox < -he.x || rox > he.x) miss = true; }
        else {
          var ix1 = (-he.x - rox) / rdx, ix2 = (he.x - rox) / rdx, sx = -1;
          if (ix1 > ix2) { var tx = ix1; ix1 = ix2; ix2 = tx; sx = 1; }
          if (ix1 > tMin) { tMin = ix1; hitAx = 0; hitSgn = sx; }
          if (ix2 < tMax) tMax = ix2;
          if (tMin > tMax) miss = true;
        }
        if (miss) continue;

        if (Math.abs(rdy) < FW.EPSILON) { if (roy < -he.y || roy > he.y) miss = true; }
        else {
          var iy1 = (-he.y - roy) / rdy, iy2 = (he.y - roy) / rdy, sy = -1;
          if (iy1 > iy2) { var ty = iy1; iy1 = iy2; iy2 = ty; sy = 1; }
          if (iy1 > tMin) { tMin = iy1; hitAx = 1; hitSgn = sy; }
          if (iy2 < tMax) tMax = iy2;
          if (tMin > tMax) miss = true;
        }
        if (miss) continue;

        if (Math.abs(rdz) < FW.EPSILON) { if (roz < -he.z || roz > he.z) miss = true; }
        else {
          var iz1 = (-he.z - roz) / rdz, iz2 = (he.z - roz) / rdz, sz = -1;
          if (iz1 > iz2) { var tz = iz1; iz1 = iz2; iz2 = tz; sz = 1; }
          if (iz1 > tMin) { tMin = iz1; hitAx = 2; hitSgn = sz; }
          if (iz2 < tMax) tMax = iz2;
          if (tMin > tMax) miss = true;
        }
        if (miss) continue;

        if (Math.abs(rdw) < FW.EPSILON) { if (row < -he.w || row > he.w) miss = true; }
        else {
          var iw1 = (-he.w - row) / rdw, iw2 = (he.w - row) / rdw, sw = -1;
          if (iw1 > iw2) { var tw = iw1; iw1 = iw2; iw2 = tw; sw = 1; }
          if (iw1 > tMin) { tMin = iw1; hitAx = 3; hitSgn = sw; }
          if (iw2 < tMax) tMax = iw2;
          if (tMin > tMax) miss = true;
        }
        if (miss || tMax < 0 || tMin > bestDist || tMin > rayLength) continue;

        bestDist = tMin;
        hit = true;
        var lnx = 0, lny = 0, lnz = 0, lnw = 0;
        if (hitAx === 0) lnx = hitSgn;
        else if (hitAx === 1) lny = hitSgn;
        else if (hitAx === 2) lnz = hitSgn;
        else if (hitAx === 3) lnw = hitSgn;
        else lny = 1;

        if (isOBB) {
          this._localHitNormal.set(lnx, lny, lnz, lnw);
          rMat.transformVector4(this._localHitNormal, this._scratchDownDir);
          nx = this._scratchDownDir.x; ny = this._scratchDownDir.y; nz = this._scratchDownDir.z; nw = this._scratchDownDir.w;
        } else {
          nx = lnx; ny = lny; nz = lnz; nw = lnw;
        }
      }
    }
  }

  if (!hit) return -1;
  this._scratchDownDir.set(nx, ny, nz, nw);
  return bestDist;
};

/**
 * Steps 4D raycast wheel suspension, 3D XZ propulsion, 4th-axis W phase drive,
 * lateral tire grip, and 6-plane angular dynamics (Zero-GC).
 * @param {number} dt Fixed delta time in seconds
 * @param {FW.Scene4D|Object} [worldContext] Scene4D or `{ terrain, physics, entities }`
 */
FW.HyperVehicle4D.prototype.update = function (dt, worldContext) {
  if (!this.entity || dt <= 0) return;
  var ent = this.entity;
  var terrain = worldContext && worldContext.terrain ? worldContext.terrain : null;
  var physics = worldContext && worldContext.physics ? worldContext.physics : null;
  var entities = worldContext && worldContext.entities ? worldContext.entities : null;
  var invMass = this.mass > FW.EPSILON ? 1.0 / this.mass : 0.0;

  var rotMat = ent.getRotationMatrix();
  rotMat.transformVector4(this._localForward, this._worldForward);
  rotMat.transformVector4(this._localRight, this._worldRight);
  rotMat.transformVector4(this._localUp, this._worldUp);
  rotMat.transformVector4(this._localAna, this._worldAna);

  var force = this._scratchForce.set(0, 0, 0, 0);
  var torque = this._scratchTorque.set(0, 0, 0, 0);

  // Apply 4D gravity if chassis does not have Physics4D stepping it
  var gravY = (physics && physics.gravity) ? physics.gravity.y : -9.8;
  force.y += this.mass * gravY;

  var groundedCount = 0;
  var invDt = 1.0 / dt;
  var wCount = this.wheels.length;
  var shareInv = wCount > 0 ? (1.0 / wCount) : 1.0;

  for (var i = 0; i < wCount; i++) {
    var w = this.wheels[i];
    w.prevCompression = w.compression;
    w.steerAngle = w.isSteerable ? (this.steerXZ * this.maxSteerAngle) : 0.0;

    // World mount point and lever arm from chassis center
    rotMat.transformVector4(w.localPos, this._scratchArm);
    this._scratchOrigin.copy(ent.position).add(this._scratchArm);
    this._scratchDownDir.set(-this._worldUp.x, -this._worldUp.y, -this._worldUp.z, -this._worldUp.w);

    var rayLen = w.restLength + w.radius;
    var hitDist = this._castWheelRay4D(this._scratchOrigin, this._scratchDownDir, rayLen, terrain, physics, entities);

    if (hitDist >= 0 && hitDist <= rayLen) {
      w.isGrounded = true;
      groundedCount++;
      w.compression = Math.max(0.0, rayLen - hitDist);
      w.contactNormal.copy(this._scratchDownDir);
      w.contactPoint.set(
        this._scratchOrigin.x - this._worldUp.x * hitDist,
        this._scratchOrigin.y - this._worldUp.y * hitDist,
        this._scratchOrigin.z - this._worldUp.z * hitDist,
        this._scratchOrigin.w - this._worldUp.w * hitDist
      );

      // Hooke spring + velocity damper along 4D contact normal
      var compVel = (w.compression - w.prevCompression) * invDt;
      var springF = Math.max(0.0, w.compression * w.stiffness + compVel * w.damping);
      w.suspensionForce = springF;

      var fSusX = w.contactNormal.x * springF;
      var fSusY = w.contactNormal.y * springF;
      var fSusZ = w.contactNormal.z * springF;
      var fSusW = w.contactNormal.w * springF;

      force.x += fSusX;
      force.y += fSusY;
      force.z += fSusZ;
      force.w += fSusW;

      // Pitch (YZ), Roll (XY), and 4D YW suspension torque from lever arm
      var arm = this._scratchArm;
      var inertiaScale = 0.00045;
      torque.yz += (arm.y * fSusZ - arm.z * fSusY) * inertiaScale;
      torque.xy += (arm.x * fSusY - arm.y * fSusX) * inertiaScale;
      torque.yw += (arm.y * fSusW - arm.w * fSusY) * inertiaScale;

      // Steered wheel forward & right basis in the XZ plane
      var cs = Math.cos(w.steerAngle);
      var sn = Math.sin(w.steerAngle);
      var wfX = this._worldForward.x * cs + this._worldRight.x * sn;
      var wfY = this._worldForward.y * cs + this._worldRight.y * sn;
      var wfZ = this._worldForward.z * cs + this._worldRight.z * sn;
      var wfW = this._worldForward.w * cs + this._worldRight.w * sn;

      var wrX = this._worldRight.x * cs - this._worldForward.x * sn;
      var wrY = this._worldRight.y * cs - this._worldForward.y * sn;
      var wrZ = this._worldRight.z * cs - this._worldForward.z * sn;
      var wrW = this._worldRight.w * cs - this._worldForward.w * sn;

      // Velocity at wheel contact point (including XZ yaw angular contribution)
      var vx = ent.velocity.x - this.angularVelocity.xz * arm.z;
      var vy = ent.velocity.y;
      var vz = ent.velocity.z + this.angularVelocity.xz * arm.x;
      var vw = ent.velocity.w + this.angularVelocity.xw * arm.x + this.angularVelocity.zw * arm.z;

      var forwardSpeed = vx * wfX + vy * wfY + vz * wfZ + vw * wfW;
      var lateralSpeed = vx * wrX + vy * wrY + vz * wrZ + vw * wrW;
      var wAxisSpeed = vx * this._worldAna.x + vy * this._worldAna.y + vz * this._worldAna.z + vw * this._worldAna.w;

      // 3D Longitudinal drive & braking force
      var driveF = 0.0;
      if (w.isPowered && Math.abs(this.throttle) > 0.001) {
        driveF += this.throttle * this.maxEngineForce * shareInv;
      }
      if (this.brake > 0.001 && Math.abs(forwardSpeed) > 0.01) {
        driveF -= Math.sign(forwardSpeed) * this.brake * this.maxBrakeForce * shareInv;
      }

      // Lateral tire friction (prevents uncontrollable sideways drift)
      var latF = -lateralSpeed * this.lateralGrip * this.mass * shareInv;

      // 4th-dimensional W-axis phase drive & W-axis lateral stabilization
      var wDriveF = 0.0;
      if (w.isWPowered && Math.abs(this.wThrottle) > 0.001) {
        wDriveF += this.wThrottle * this.maxWDriveForce * shareInv;
      } else {
        wDriveF -= wAxisSpeed * this.wGrip * this.mass * shareInv;
      }

      var wxF = wfX * driveF + wrX * latF + this._worldAna.x * wDriveF;
      var wyF = wfY * driveF + wrY * latF + this._worldAna.y * wDriveF;
      var wzF = wfZ * driveF + wrZ * latF + this._worldAna.z * wDriveF;
      var wwF = wfW * driveF + wrW * latF + this._worldAna.w * wDriveF;

      force.x += wxF;
      force.y += wyF;
      force.z += wzF;
      force.w += wwF;

      // Yaw torque in XZ, plus XW / ZW hyperplane steering torques
      var steerInertia = 0.00055;
      torque.xz += (arm.x * wzF - arm.z * wxF) * steerInertia;
      if (w.isSteerable) {
        torque.xz -= this.steerXZ * forwardSpeed * 0.42;
      }

      w.spinAngle += (forwardSpeed / Math.max(0.05, w.radius)) * dt;
      w.wPhaseAngle += (wAxisSpeed / Math.max(0.05, w.radius)) * dt;
    } else {
      w.isGrounded = false;
      w.compression = 0.0;
      w.suspensionForce = 0.0;
    }

    // Synchronize optional visual wheel Entity4D transform
    if (w.visualEntity) {
      var drop = w.restLength - w.compression;
      this._scratchArm.set(w.localPos.x, w.localPos.y - drop, w.localPos.z, w.localPos.w);
      rotMat.transformVector4(this._scratchArm, w.visualEntity.position);
      w.visualEntity.position.add(ent.position);
      w.visualEntity.rotation.copy(ent.rotation);
      w.visualEntity.rotation.xz += w.steerAngle;
      w.visualEntity.rotation.yz += w.spinAngle;
      w.visualEntity.rotation.yw += w.wPhaseAngle;
    }
  }

  this.groundedWheelCount = groundedCount;

  // Apply XW and ZW hyperplane steering angular acceleration
  if (Math.abs(this.steerXW) > 0.001) {
    torque.xw += this.steerXW * this.maxHyperSteerRate * 4.5;
  }
  if (Math.abs(this.steerZW) > 0.001) {
    torque.zw += this.steerZW * this.maxHyperSteerRate * 4.5;
  }

  // Self-righting stabilization in XY (roll), YZ (pitch), and YW (4D tilt) when grounded
  if (this.autoStabilizeRollPitch && groundedCount > 0) {
    torque.xy -= ent.rotation.xy * this.stabilizeStrength;
    torque.yz -= ent.rotation.yz * this.stabilizeStrength;
    torque.yw -= ent.rotation.yw * (this.stabilizeStrength * 0.75);
  }

  // Integrate linear 4D velocity & position
  var linDamp = Math.exp(-this.linearDamping * dt);
  ent.velocity.x = (ent.velocity.x + force.x * invMass * dt) * linDamp;
  ent.velocity.y = (ent.velocity.y + force.y * invMass * dt) * linDamp;
  ent.velocity.z = (ent.velocity.z + force.z * invMass * dt) * linDamp;
  ent.velocity.w = (ent.velocity.w + force.w * invMass * dt) * linDamp;

  ent.position.x += ent.velocity.x * dt;
  ent.position.y += ent.velocity.y * dt;
  ent.position.z += ent.velocity.z * dt;
  ent.position.w += ent.velocity.w * dt;

  // Integrate 6-plane 4D angular velocity & Euler4D orientation
  var angDamp = Math.exp(-this.angularDamping * dt);
  this.angularVelocity.xy = (this.angularVelocity.xy + torque.xy * dt) * angDamp;
  this.angularVelocity.xz = (this.angularVelocity.xz + torque.xz * dt) * angDamp;
  this.angularVelocity.yz = (this.angularVelocity.yz + torque.yz * dt) * angDamp;
  this.angularVelocity.xw = (this.angularVelocity.xw + torque.xw * dt) * angDamp;
  this.angularVelocity.yw = (this.angularVelocity.yw + torque.yw * dt) * angDamp;
  this.angularVelocity.zw = (this.angularVelocity.zw + torque.zw * dt) * angDamp;

  ent.rotation.xy += this.angularVelocity.xy * dt;
  ent.rotation.xz += this.angularVelocity.xz * dt;
  ent.rotation.yz += this.angularVelocity.yz * dt;
  ent.rotation.xw += this.angularVelocity.xw * dt;
  ent.rotation.yw += this.angularVelocity.yw * dt;
  ent.rotation.zw += this.angularVelocity.zw * dt;
};

/**
 * 4D Voronoi Polytope Fracture & Shattering System (`FW.Fracture4D`).
 * Performs 4-dimensional Voronoi cell decomposition via 4D hyperplane half-space clipping
 * (`n4 · x <= d`), generating convex 4D polytope shards with tetrahedral decomposition
 * (`tetrahedra`) and outward 4D normals (`normals4D`), and launches them with 4D linear
 * velocity `(vx, vy, vz, vw)` and 6-plane `Euler4D` angular velocity.
 * @namespace FW.Fracture4D
 */
FW.Fracture4D = {
  _shardPool: [],
  _tmpMat: new FW.Matrix4D(),
  _tmpVec: new FW.Vector4(),
  _localImpact: new FW.Vector4()
};

/**
 * Extracts all unique 4D boundary faces (triangles in 4D) of a Polytope as vertex coordinate tuples.
 * @private
 */
FW.Fracture4D._extractBoundaryFaces = function (polytope) {
  var verts = polytope.vertices;
  var tets = polytope.tetrahedra;
  var tCount = polytope.tetraCount;
  var faceMap = Object.create(null);
  var faces = [];

  // 4 triangular faces per tetrahedron
  var triCombos = [
    [0, 1, 2, 3],
    [0, 1, 3, 2],
    [0, 2, 3, 1],
    [1, 2, 3, 0]
  ];

  for (var t = 0; t < tCount; t++) {
    var base = t * 4;
    for (var c = 0; c < 4; c++) {
      var i0 = tets[base + triCombos[c][0]];
      var i1 = tets[base + triCombos[c][1]];
      var i2 = tets[base + triCombos[c][2]];

      // Canonical sorted key for face deduplication
      var a = i0, b = i1, d = i2, tmp;
      if (a > b) { tmp = a; a = b; b = tmp; }
      if (b > d) { tmp = b; b = d; d = tmp; }
      if (a > b) { tmp = a; a = b; b = tmp; }
      var key = a + '_' + b + '_' + d;

      if (faceMap[key] === undefined) {
        faceMap[key] = faces.length;
        faces.push({
          verts: [
            [verts[i0 * 4], verts[i0 * 4 + 1], verts[i0 * 4 + 2], verts[i0 * 4 + 3]],
            [verts[i1 * 4], verts[i1 * 4 + 1], verts[i1 * 4 + 2], verts[i1 * 4 + 3]],
            [verts[i2 * 4], verts[i2 * 4 + 1], verts[i2 * 4 + 2], verts[i2 * 4 + 3]]
          ],
          count: 1
        });
      } else {
        faces[faceMap[key]].count++;
      }
    }
  }

  // Keep exterior boundary triangles (shared by only 1 tetrahedron), fallback to all if closed manifold
  var exterior = [];
  for (var f = 0; f < faces.length; f++) {
    if (faces[f].count === 1) exterior.push(faces[f].verts);
  }
  if (exterior.length === 0) {
    for (var f2 = 0; f2 < faces.length; f2++) exterior.push(faces[f2].verts);
  }
  return exterior;
};

/**
 * Clips a convex 4D polygon (array of `[x,y,z,w]` points) against a 4D half-space `n · p <= dist`.
 * Returns the clipped polygon and records any newly generated cut-edge segment on the hyperplane.
 * @private
 */
FW.Fracture4D._clipPolygon4D = function (polyVerts, nx, ny, nz, nw, dist, outCutEdges) {
  var len = polyVerts.length;
  if (len === 0) return [];
  var result = [];
  var cutPts = [];

  for (var i = 0; i < len; i++) {
    var cur = polyVerts[i];
    var nxt = polyVerts[(i + 1) % len];
    var dCur = cur[0] * nx + cur[1] * ny + cur[2] * nz + cur[3] * nw - dist;
    var dNxt = nxt[0] * nx + nxt[1] * ny + nxt[2] * nz + nxt[3] * nw - dist;
    var inCur = dCur <= 1e-6;
    var inNxt = dNxt <= 1e-6;

    if (inCur) {
      result.push(cur);
    }
    if (inCur !== inNxt) {
      var denom = dCur - dNxt;
      var t = Math.abs(denom) > 1e-9 ? (dCur / denom) : 0.5;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      var inter = [
        cur[0] + (nxt[0] - cur[0]) * t,
        cur[1] + (nxt[1] - cur[1]) * t,
        cur[2] + (nxt[2] - cur[2]) * t,
        cur[3] + (nxt[3] - cur[3]) * t
      ];
      result.push(inter);
      cutPts.push(inter);
    }
  }

  if (cutPts.length >= 2 && outCutEdges) {
    outCutEdges.push([cutPts[0], cutPts[1]]);
  }
  return result;
};

/**
 * Computes a convex 4D Voronoi shard Polytope by clipping `baseFaces` against all bisector
 * 4D hyperplanes between `seedIdx` and every other Voronoi site, then tetrahedralizing
 * from the shard's 4D interior centroid (fan-tetrahedralization).
 * @private
 */
FW.Fracture4D._buildVoronoiCellPolytope = function (baseFaces, sites, seedIdx) {
  var sA = sites[seedIdx];
  var polygons = new Array(baseFaces.length);
  for (var f = 0; f < baseFaces.length; f++) {
    polygons[f] = baseFaces[f];
  }

  for (var j = 0; j < sites.length; j++) {
    if (j === seedIdx) continue;
    var sB = sites[j];
    var dx = sB[0] - sA[0];
    var dy = sB[1] - sA[1];
    var dz = sB[2] - sA[2];
    var dw = sB[3] - sA[3];
    var len = Math.sqrt(dx * dx + dy * dy + dz * dz + dw * dw);
    if (len < 1e-6) continue;

    var invLen = 1.0 / len;
    var nx = dx * invLen;
    var ny = dy * invLen;
    var nz = dz * invLen;
    var nw = dw * invLen;

    // Perpendicular bisector hyperplane midpoint in 4D
    var mx = (sA[0] + sB[0]) * 0.5;
    var my = (sA[1] + sB[1]) * 0.5;
    var mz = (sA[2] + sB[2]) * 0.5;
    var mw = (sA[3] + sB[3]) * 0.5;
    var planeDist = mx * nx + my * ny + mz * nz + mw * nw;

    var nextPolys = [];
    var cutEdges = [];
    for (var p = 0; p < polygons.length; p++) {
      var clipped = FW.Fracture4D._clipPolygon4D(polygons[p], nx, ny, nz, nw, planeDist, cutEdges);
      if (clipped.length >= 3) {
        nextPolys.push(clipped);
      }
    }

    // Cap the 4D Voronoi bisector hyperplane cut by triangulating cutEdges around their 4D centroid
    if (cutEdges.length >= 3) {
      var cx = 0, cy = 0, cz = 0, cw = 0, cnt = 0;
      for (var e = 0; e < cutEdges.length; e++) {
        var p0 = cutEdges[e][0], p1 = cutEdges[e][1];
        cx += p0[0] + p1[0];
        cy += p0[1] + p1[1];
        cz += p0[2] + p1[2];
        cw += p0[3] + p1[3];
        cnt += 2;
      }
      var capCenter = [cx / cnt, cy / cnt, cz / cnt, cw / cnt];
      for (var e2 = 0; e2 < cutEdges.length; e2++) {
        var ep0 = cutEdges[e2][0];
        var ep1 = cutEdges[e2][1];
        var d01 = (ep0[0] - ep1[0]) * (ep0[0] - ep1[0]) +
                  (ep0[1] - ep1[1]) * (ep0[1] - ep1[1]) +
                  (ep0[2] - ep1[2]) * (ep0[2] - ep1[2]) +
                  (ep0[3] - ep1[3]) * (ep0[3] - ep1[3]);
        if (d01 > 1e-8) {
          nextPolys.push([capCenter, ep0, ep1]);
        }
      }
    }

    polygons = nextPolys;
    if (polygons.length === 0) return null;
  }

  if (polygons.length < 2) return null;

  // Deduplicate 4D vertices and compute shard centroid
  var vertMap = Object.create(null);
  var uniqueVerts = [];
  var sumX = 0, sumY = 0, sumZ = 0, sumW = 0;

  function registerVert(pt) {
    var k = Math.round(pt[0] * 10000) + ',' + Math.round(pt[1] * 10000) + ',' +
            Math.round(pt[2] * 10000) + ',' + Math.round(pt[3] * 10000);
    var idx = vertMap[k];
    if (idx === undefined) {
      idx = uniqueVerts.length;
      vertMap[k] = idx;
      uniqueVerts.push(pt);
      sumX += pt[0]; sumY += pt[1]; sumZ += pt[2]; sumW += pt[3];
    }
    return idx;
  }

  var polyIndices = new Array(polygons.length);
  for (var pi = 0; pi < polygons.length; pi++) {
    var pg = polygons[pi];
    var idxRow = new Array(pg.length);
    for (var vi = 0; vi < pg.length; vi++) {
      idxRow[vi] = registerVert(pg[vi]);
    }
    polyIndices[pi] = idxRow;
  }

  var vCount = uniqueVerts.length;
  if (vCount < 4) return null;

  var centX = sumX / vCount;
  var centY = sumY / vCount;
  var centZ = sumZ / vCount;
  var centW = sumW / vCount;

  // Re-center shard vertices around its own 4D centroid so physics rotation is balanced
  var totalVerts = vCount + 1;
  var vertsF32 = new Float32Array(totalVerts * 4);
  for (var u = 0; u < vCount; u++) {
    var uv = uniqueVerts[u];
    vertsF32[u * 4]     = uv[0] - centX;
    vertsF32[u * 4 + 1] = uv[1] - centY;
    vertsF32[u * 4 + 2] = uv[2] - centZ;
    vertsF32[u * 4 + 3] = uv[3] - centW;
  }
  // Last vertex is the local 4D centroid (0, 0, 0, 0) anchoring the fan tetrahedra
  var centerIdx = vCount;
  vertsF32[centerIdx * 4]     = 0;
  vertsF32[centerIdx * 4 + 1] = 0;
  vertsF32[centerIdx * 4 + 2] = 0;
  vertsF32[centerIdx * 4 + 3] = 0;

  var tets = [];
  for (var fIdx = 0; fIdx < polyIndices.length; fIdx++) {
    var ring = polyIndices[fIdx];
    if (ring.length < 3) continue;
    var i0 = ring[0];
    for (var k = 1; k < ring.length - 1; k++) {
      var i1 = ring[k];
      var i2 = ring[k + 1];
      if (i0 !== i1 && i1 !== i2 && i0 !== i2) {
        tets.push(i0, i1, i2, centerIdx);
      }
    }
  }

  if (tets.length < 4) return null;
  var IndexArray = totalVerts > 65535 ? Uint32Array : Uint16Array;
  var poly = new FW.Polytope(vertsF32, new IndexArray(tets));

  return {
    polytope: poly,
    localCentroid: new FW.Vector4(centX, centY, centZ, centW)
  };
};

/**
 * Shatters a 4D `Entity4D` into convex 4D Voronoi polytope shards clustered around `impactPos4`,
 * adds them to `scene` with 4D linear velocities `(vx, vy, vz, vw)`, 6-plane `Euler4D` spin,
 * and 4D colliders, and automatically updates & removes expired shards.
 * @param {FW.Scene4D} scene
 * @param {FW.Entity4D} entity
 * @param {FW.Vector4} impactPos4
 * @param {Object} [options]
 * @returns {FW.Entity4D[]} Array of spawned 4D fracture shard entities
 */
FW.Fracture4D.shatter = function (scene, entity, impactPos4, options) {
  if (!scene || !entity || !entity.polytope) return [];
  var opts = options || {};
  var pieceCount = Math.max(3, Math.min(24, (opts.pieces !== undefined ? opts.pieces : 10) | 0));
  var explosionForce = opts.explosionForce !== undefined ? opts.explosionForce : 6.5;
  var angularForce = opts.angularForce !== undefined ? opts.angularForce : 4.2;
  var lifetime = opts.lifetime !== undefined ? opts.lifetime : 4.5;
  var impactConcentration = opts.impactConcentration !== undefined ? opts.impactConcentration : 0.72;
  var removeOriginal = opts.removeOriginal !== undefined ? !!opts.removeOriginal : true;

  var rotMat = entity.getRotationMatrix();
  var sx = entity.scale.x, sy = entity.scale.y, sz = entity.scale.z, sw = entity.scale.w;
  var rBound = entity.polytope.boundingRadius4D;

  // Transform world impactPos4 into entity's unscaled local 4D polytope space
  var imp = impactPos4 || entity.position;
  FW.Fracture4D._tmpVec.set(
    imp.x - entity.position.x,
    imp.y - entity.position.y,
    imp.z - entity.position.z,
    imp.w - entity.position.w
  );
  rotMat.transformVector4Transposed(FW.Fracture4D._tmpVec, FW.Fracture4D._localImpact);
  FW.Fracture4D._localImpact.set(
    FW.Fracture4D._localImpact.x / (Math.abs(sx) > FW.EPSILON ? sx : 1),
    FW.Fracture4D._localImpact.y / (Math.abs(sy) > FW.EPSILON ? sy : 1),
    FW.Fracture4D._localImpact.z / (Math.abs(sz) > FW.EPSILON ? sz : 1),
    FW.Fracture4D._localImpact.w / (Math.abs(sw) > FW.EPSILON ? sw : 1)
  );

  // Generate 4D Voronoi sites biased toward localImpact (higher fracture density near impact)
  var sites = new Array(pieceCount);
  var lix = FW.Fracture4D._localImpact.x;
  var liy = FW.Fracture4D._localImpact.y;
  var liz = FW.Fracture4D._localImpact.z;
  var liw = FW.Fracture4D._localImpact.w;

  for (var i = 0; i < pieceCount; i++) {
    var rx = (Math.random() * 2 - 1) * rBound * 0.85;
    var ry = (Math.random() * 2 - 1) * rBound * 0.85;
    var rz = (Math.random() * 2 - 1) * rBound * 0.85;
    var rw = (Math.random() * 2 - 1) * rBound * 0.85;
    var bias = (i < Math.ceil(pieceCount * 0.65)) ? impactConcentration : (impactConcentration * 0.25);
    sites[i] = [
      rx * (1 - bias) + (lix + (Math.random() * 2 - 1) * rBound * 0.25) * bias,
      ry * (1 - bias) + (liy + (Math.random() * 2 - 1) * rBound * 0.25) * bias,
      rz * (1 - bias) + (liz + (Math.random() * 2 - 1) * rBound * 0.25) * bias,
      rw * (1 - bias) + (liw + (Math.random() * 2 - 1) * rBound * 0.25) * bias
    ];
  }

  var baseFaces = FW.Fracture4D._extractBoundaryFaces(entity.polytope);
  var spawnedShards = [];
  var shardMat = opts.material || entity.material;

  for (var s = 0; s < pieceCount; s++) {
    var cell = FW.Fracture4D._buildVoronoiCellPolytope(baseFaces, sites, s);
    if (!cell || !cell.polytope) continue;

    var shard = new FW.Entity4D(cell.polytope, shardMat);
    shard.tag = (entity.tag || 'entity') + '_shard4d';
    shard.scale.copy(entity.scale);
    shard.rotation.copy(entity.rotation);

    // Transform shard's local 4D centroid back to world 4D coordinates
    FW.Fracture4D._tmpVec.set(
      cell.localCentroid.x * sx,
      cell.localCentroid.y * sy,
      cell.localCentroid.z * sz,
      cell.localCentroid.w * sw
    );
    rotMat.transformVector4(FW.Fracture4D._tmpVec, shard.position);
    shard.position.add(entity.position);

    // Radial 4D impulse away from impactPos4 across X, Y, Z, and W
    var dx = shard.position.x - imp.x;
    var dy = shard.position.y - imp.y;
    var dz = shard.position.z - imp.z;
    var dw = shard.position.w - imp.w;
    var dist = Math.sqrt(dx * dx + dy * dy + dz * dz + dw * dw);
    if (dist < FW.EPSILON) {
      dx = Math.random() * 2 - 1;
      dy = Math.random() * 2 - 1;
      dz = Math.random() * 2 - 1;
      dw = Math.random() * 2 - 1;
      dist = Math.sqrt(dx * dx + dy * dy + dz * dz + dw * dw) || 1;
    }

    var falloff = 1.0 / (0.65 + dist);
    var speed = explosionForce * falloff * (0.75 + Math.random() * 0.5);
    var invDist = speed / dist;

    shard.velocity.set(
      entity.velocity.x + dx * invDist,
      entity.velocity.y + dy * invDist + explosionForce * 0.28,
      entity.velocity.z + dz * invDist,
      entity.velocity.w + dw * invDist
    );

    // 6-plane angular velocity (Euler4D)
    var spinScale = angularForce * (0.5 + Math.random() * 0.8);
    shard.angularVelocity4D = new FW.Euler4D(
      (Math.random() * 2 - 1) * spinScale,
      (Math.random() * 2 - 1) * spinScale,
      (Math.random() * 2 - 1) * spinScale,
      (Math.random() * 2 - 1) * spinScale,
      (Math.random() * 2 - 1) * spinScale,
      (Math.random() * 2 - 1) * spinScale
    );

    var maxS = Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz), Math.abs(sw));
    var shardRad = Math.max(0.08, cell.polytope.boundingRadius4D * maxS * 0.65);
    shard.collider = FW.Physics4D.createHypersphereCollider(shardRad, 0.25, 0.45, false);

    shard._fractureLife = lifetime;
    shard._fractureMaxLife = lifetime;
    scene.addObject(shard);
    spawnedShards.push(shard);
    FW.Fracture4D._shardPool.push({ scene: scene, entity: shard });
  }

  if (scene.particles) {
    scene.particles.burst(imp, 36, explosionForce * 0.85, shardMat ? shardMat.rimColor : [0.5, 0.95, 1.0]);
  }

  if (removeOriginal) {
    scene.removeObject(entity);
  }

  return spawnedShards;
};

/**
 * Updates 6-plane spin and lifetime decay for all active 4D fracture shards (Zero-GC).
 * Automatically invoked inside `Scene4D.prototype.onUpdate`.
 * @param {number} dt
 */
FW.Fracture4D.update = function (dt) {
  var pool = FW.Fracture4D._shardPool;
  for (var i = pool.length - 1; i >= 0; i--) {
    var item = pool[i];
    var sh = item.entity;
    var sc = item.scene;
    if (!sh || !sc || sc.entities.indexOf(sh) === -1) {
      pool.splice(i, 1);
      continue;
    }

    var av = sh.angularVelocity4D;
    if (av) {
      sh.rotation.xy += av.xy * dt;
      sh.rotation.xz += av.xz * dt;
      sh.rotation.yz += av.yz * dt;
      sh.rotation.xw += av.xw * dt;
      sh.rotation.yw += av.yw * dt;
      sh.rotation.zw += av.zw * dt;
    }

    sh._fractureLife -= dt;
    if (sh._fractureLife <= 0) {
      sc.removeObject(sh);
      pool.splice(i, 1);
    } else if (sh._fractureLife < 0.75) {
      var shrink = Math.max(0.01, sh._fractureLife / 0.75);
      sh.scale.scale(Math.pow(shrink, dt * 3.0));
    }
  }
};


// ============================================================================
// 22. 4D BEHAVIOR TREE AI & 4D STEALTH HYPER-VISION SENSOR (ZERO-GC)
// ============================================================================

/**
 * Modular 4D Behavior Tree AI Framework (`FW.BehaviorTree4D`).
 * Provides `SUCCESS`, `FAILURE`, `RUNNING` statuses, a shared `Blackboard`,
 * composite nodes (`Sequence`, `Selector`, `Parallel`), decorator nodes
 * (`Inverter`, `Repeater`, `Cooldown`), and leaf nodes (`Condition`, `Action`).
 * @class
 * @param {Object} rootNode
 * @param {FW.BehaviorTree4D.Blackboard} [blackboard]
 */
FW.BehaviorTree4D = function BehaviorTree4D(rootNode, blackboard) {
  this.root = rootNode || null;
  this.blackboard = blackboard || new FW.BehaviorTree4D.Blackboard();
  this.lastStatus = FW.BehaviorTree4D.FAILURE;
  this._context = { dt: 0, blackboard: this.blackboard, agent: null, scene: null };
};

FW.BehaviorTree4D.SUCCESS = 'SUCCESS';
FW.BehaviorTree4D.FAILURE = 'FAILURE';
FW.BehaviorTree4D.RUNNING = 'RUNNING';

/**
 * Shared key-value memory store for 4D AI agents.
 * @class
 */
FW.BehaviorTree4D.Blackboard = function Blackboard() {
  this._data = Object.create(null);
};

FW.BehaviorTree4D.Blackboard.prototype.set = function (key, value) {
  this._data[key] = value;
  return this;
};

FW.BehaviorTree4D.Blackboard.prototype.get = function (key, defaultValue) {
  var v = this._data[key];
  return v !== undefined ? v : defaultValue;
};

FW.BehaviorTree4D.Blackboard.prototype.has = function (key) {
  return this._data[key] !== undefined;
};

FW.BehaviorTree4D.Blackboard.prototype.delete = function (key) {
  delete this._data[key];
};

FW.BehaviorTree4D.Blackboard.prototype.clear = function () {
  this._data = Object.create(null);
};

/**
 * Evaluates one tick of the 4D behavior tree without allocating context objects (Zero-GC).
 * @param {number} dt
 * @param {FW.Entity4D} [agent]
 * @param {FW.Scene4D} [scene]
 * @returns {'SUCCESS'|'FAILURE'|'RUNNING'}
 */
FW.BehaviorTree4D.prototype.tick = function (dt, agent, scene) {
  if (!this.root) return FW.BehaviorTree4D.FAILURE;
  this._context.dt = dt;
  this._context.blackboard = this.blackboard;
  this._context.agent = agent || null;
  this._context.scene = scene || null;
  this.lastStatus = this.root.tick(this._context);
  return this.lastStatus;
};

/**
 * Resets internal state of all nodes in the tree.
 */
FW.BehaviorTree4D.prototype.reset = function () {
  if (this.root && typeof this.root.reset === 'function') {
    this.root.reset();
  }
};

// --- Composite Nodes ---

/**
 * Executes children sequentially until one fails or returns RUNNING.
 * @class
 * @param {Object[]} children
 */
FW.BehaviorTree4D.Sequence = function Sequence(children) {
  this.children = children || [];
  this._runningIndex = 0;
};

FW.BehaviorTree4D.Sequence.prototype.reset = function () {
  this._runningIndex = 0;
  for (var i = 0; i < this.children.length; i++) {
    if (this.children[i].reset) this.children[i].reset();
  }
};

FW.BehaviorTree4D.Sequence.prototype.tick = function (ctx) {
  for (var i = this._runningIndex; i < this.children.length; i++) {
    var status = this.children[i].tick(ctx);
    if (status === FW.BehaviorTree4D.RUNNING) {
      this._runningIndex = i;
      return FW.BehaviorTree4D.RUNNING;
    }
    if (status === FW.BehaviorTree4D.FAILURE) {
      this._runningIndex = 0;
      return FW.BehaviorTree4D.FAILURE;
    }
  }
  this._runningIndex = 0;
  return FW.BehaviorTree4D.SUCCESS;
};

/**
 * Executes children in order until one succeeds or returns RUNNING.
 * @class
 * @param {Object[]} children
 */
FW.BehaviorTree4D.Selector = function Selector(children) {
  this.children = children || [];
  this._runningIndex = 0;
};

FW.BehaviorTree4D.Selector.prototype.reset = function () {
  this._runningIndex = 0;
  for (var i = 0; i < this.children.length; i++) {
    if (this.children[i].reset) this.children[i].reset();
  }
};

FW.BehaviorTree4D.Selector.prototype.tick = function (ctx) {
  for (var i = this._runningIndex; i < this.children.length; i++) {
    var status = this.children[i].tick(ctx);
    if (status === FW.BehaviorTree4D.RUNNING) {
      this._runningIndex = i;
      return FW.BehaviorTree4D.RUNNING;
    }
    if (status === FW.BehaviorTree4D.SUCCESS) {
      this._runningIndex = 0;
      return FW.BehaviorTree4D.SUCCESS;
    }
  }
  this._runningIndex = 0;
  return FW.BehaviorTree4D.FAILURE;
};

/**
 * Executes all children concurrently in a single tick.
 * @class
 * @param {Object[]} children
 * @param {'requireAll'|'requireOne'} [policy='requireAll']
 */
FW.BehaviorTree4D.Parallel = function Parallel(children, policy) {
  this.children = children || [];
  this.policy = policy || 'requireAll';
};

FW.BehaviorTree4D.Parallel.prototype.reset = function () {
  for (var i = 0; i < this.children.length; i++) {
    if (this.children[i].reset) this.children[i].reset();
  }
};

FW.BehaviorTree4D.Parallel.prototype.tick = function (ctx) {
  var successCount = 0;
  var failureCount = 0;
  var len = this.children.length;
  for (var i = 0; i < len; i++) {
    var st = this.children[i].tick(ctx);
    if (st === FW.BehaviorTree4D.SUCCESS) successCount++;
    else if (st === FW.BehaviorTree4D.FAILURE) failureCount++;
  }
  if (this.policy === 'requireOne') {
    if (successCount > 0) return FW.BehaviorTree4D.SUCCESS;
    if (failureCount === len) return FW.BehaviorTree4D.FAILURE;
    return FW.BehaviorTree4D.RUNNING;
  }
  if (failureCount > 0) return FW.BehaviorTree4D.FAILURE;
  if (successCount === len) return FW.BehaviorTree4D.SUCCESS;
  return FW.BehaviorTree4D.RUNNING;
};

// --- Decorator Nodes ---

/**
 * Inverts SUCCESS <-> FAILURE while passing RUNNING through unchanged.
 * @class
 * @param {Object} child
 */
FW.BehaviorTree4D.Inverter = function Inverter(child) {
  this.child = child;
};

FW.BehaviorTree4D.Inverter.prototype.reset = function () {
  if (this.child && this.child.reset) this.child.reset();
};

FW.BehaviorTree4D.Inverter.prototype.tick = function (ctx) {
  if (!this.child) return FW.BehaviorTree4D.FAILURE;
  var st = this.child.tick(ctx);
  if (st === FW.BehaviorTree4D.SUCCESS) return FW.BehaviorTree4D.FAILURE;
  if (st === FW.BehaviorTree4D.FAILURE) return FW.BehaviorTree4D.SUCCESS;
  return FW.BehaviorTree4D.RUNNING;
};

/**
 * Repeats a child node `maxRepeats` times (-1 for infinite loop until FAILURE).
 * @class
 * @param {Object} child
 * @param {number} [maxRepeats=-1]
 */
FW.BehaviorTree4D.Repeater = function Repeater(child, maxRepeats) {
  this.child = child;
  this.maxRepeats = maxRepeats !== undefined ? maxRepeats : -1;
  this._count = 0;
};

FW.BehaviorTree4D.Repeater.prototype.reset = function () {
  this._count = 0;
  if (this.child && this.child.reset) this.child.reset();
};

FW.BehaviorTree4D.Repeater.prototype.tick = function (ctx) {
  if (!this.child) return FW.BehaviorTree4D.FAILURE;
  var st = this.child.tick(ctx);
  if (st === FW.BehaviorTree4D.RUNNING) return FW.BehaviorTree4D.RUNNING;
  if (st === FW.BehaviorTree4D.FAILURE) {
    this._count = 0;
    return FW.BehaviorTree4D.FAILURE;
  }
  this._count++;
  if (this.maxRepeats >= 0 && this._count >= this.maxRepeats) {
    this._count = 0;
    return FW.BehaviorTree4D.SUCCESS;
  }
  return FW.BehaviorTree4D.RUNNING;
};

/**
 * Enforces a cooldown timer (in seconds) before allowing child execution again.
 * @class
 * @param {Object} child
 * @param {number} durationSeconds
 */
FW.BehaviorTree4D.Cooldown = function Cooldown(child, durationSeconds) {
  this.child = child;
  this.duration = durationSeconds !== undefined ? durationSeconds : 1.0;
  this._remaining = 0.0;
};

FW.BehaviorTree4D.Cooldown.prototype.reset = function () {
  this._remaining = 0.0;
  if (this.child && this.child.reset) this.child.reset();
};

FW.BehaviorTree4D.Cooldown.prototype.tick = function (ctx) {
  if (this._remaining > 0.0) {
    this._remaining = Math.max(0.0, this._remaining - ctx.dt);
    return FW.BehaviorTree4D.FAILURE;
  }
  if (!this.child) return FW.BehaviorTree4D.FAILURE;
  var st = this.child.tick(ctx);
  if (st === FW.BehaviorTree4D.SUCCESS || st === FW.BehaviorTree4D.FAILURE) {
    this._remaining = this.duration;
  }
  return st;
};

// --- Leaf Nodes ---

/**
 * Leaf node evaluating a boolean predicate `fn(ctx)` -> SUCCESS / FAILURE.
 * @class
 * @param {Function} predicateFn
 */
FW.BehaviorTree4D.Condition = function Condition(predicateFn) {
  this.predicateFn = predicateFn;
};

FW.BehaviorTree4D.Condition.prototype.tick = function (ctx) {
  return this.predicateFn && this.predicateFn(ctx)
    ? FW.BehaviorTree4D.SUCCESS
    : FW.BehaviorTree4D.FAILURE;
};

/**
 * Leaf node executing an action callback `fn(ctx)` returning SUCCESS, FAILURE, or RUNNING.
 * @class
 * @param {Function} actionFn
 */
FW.BehaviorTree4D.Action = function Action(actionFn) {
  this.actionFn = actionFn;
};

FW.BehaviorTree4D.Action.prototype.tick = function (ctx) {
  if (!this.actionFn) return FW.BehaviorTree4D.FAILURE;
  var res = this.actionFn(ctx);
  if (res === true) return FW.BehaviorTree4D.SUCCESS;
  if (res === false || res === undefined) return FW.BehaviorTree4D.FAILURE;
  return res;
};

/**
 * 4D Stealth Hyper-Cone Vision Sensor & Real-time W-Hyperplane Cross-Section Visualizer (`FW.HyperVisionSensor4D`).
 * Attaches to a 4D AI `Entity4D`, performs true 4-dimensional hyper-cone angular checks,
 * 4D Euclidean distance checks, and 4D Line-of-Sight raycast occlusion checks across `(X, Y, Z, W)`.
 * If a player shifts along the W-axis behind a 4D wall, 4D line-of-sight is blocked and awareness decays.
 * Renders the exact 3D slice of the 4D hyper-cone intersected by the active camera W-hyperplane
 * (Green = idle, Yellow = suspicious, Red = detected) in Zero-GC.
 * @class
 * @param {FW.Entity4D} ownerEntity
 * @param {Object} [options]
 */
FW.HyperVisionSensor4D = function HyperVisionSensor4D(ownerEntity, options) {
  var opts = options || {};
  this.owner = ownerEntity;
  this.fovAngle4D = opts.fovAngle4D !== undefined ? opts.fovAngle4D : (65 * Math.PI / 180);
  this.viewDistance4D = opts.viewDistance4D !== undefined ? opts.viewDistance4D : 12.0;
  this.localForward = opts.localForward ? opts.localForward.clone().normalize() : new FW.Vector4(0, 0, -1, 0);
  this.eyeOffset = opts.eyeOffset ? opts.eyeOffset.clone() : new FW.Vector4(0, 0.35, 0, 0);

  this.awareness = 0.0;
  this.gainRate = opts.gainRate !== undefined ? opts.gainRate : 0.85;
  this.decayRate = opts.decayRate !== undefined ? opts.decayRate : 0.38;
  this.suspiciousThreshold = opts.suspiciousThreshold !== undefined ? opts.suspiciousThreshold : 0.35;
  this.detectedThreshold = opts.detectedThreshold !== undefined ? opts.detectedThreshold : 0.95;

  this.state = 'idle'; // 'idle' | 'suspicious' | 'detected'
  this.hasLineOfSight = false;
  this.targetInCone = false;
  this.lastKnownPosition = new FW.Vector4();
  this.hasLastKnownPosition = false;
  this.visible = opts.visible !== undefined ? !!opts.visible : true;
  this.sliceRings = opts.sliceRings !== undefined ? Math.max(3, opts.sliceRings | 0) : 8;
  this.sliceSegments = opts.sliceSegments !== undefined ? Math.max(8, opts.sliceSegments | 0) : 20;

  this._listeners = Object.create(null);

  // Zero-GC scratch objects & pre-allocated line/polygon render buffers
  this._eyeWorld = new FW.Vector4();
  this._forwardWorld = new FW.Vector4();
  this._toTarget = new FW.Vector4();
  this._physics = new FW.Physics4D();
  this._basisU = new FW.Vector4();
  this._basisV = new FW.Vector4();
  this._basisW = new FW.Vector4();
  this._ringCenter = new FW.Vector4();
  this._ptA = new FW.Vector4();
  this._ptB = new FW.Vector4();

  var maxLineVerts = (this.sliceRings * this.sliceSegments * 2) + (this.sliceSegments * 2) + 64;
  this._lineBuffer = new Float32Array(maxLineVerts * 7);
};

FW.EventEmitter.mixin(FW.HyperVisionSensor4D);

/**
 * Evaluates 4D hyper-cone vision + 4D raycast line-of-sight against `targetEntity`
 * and updates `awareness` (0..1) and emits `suspicious`, `detected`, and `lost` events (Zero-GC).
 * @param {number} dt
 * @param {FW.Entity4D} targetEntity
 * @param {FW.Entity4D[]} [obstacles] All scene entities for 4D line-of-sight occlusion
 * @returns {boolean} True if target is currently visible inside the unoccluded 4D hyper-cone
 */
FW.HyperVisionSensor4D.prototype.update = function (dt, targetEntity, obstacles) {
  if (!this.owner || !targetEntity) return false;

  var rotMat = this.owner.getRotationMatrix();
  rotMat.transformVector4(this.eyeOffset, this._eyeWorld);
  this._eyeWorld.add(this.owner.position);
  rotMat.transformVector4(this.localForward, this._forwardWorld).normalize();

  this._toTarget.copy(targetEntity.position).sub(this._eyeWorld);
  var dist4D = this._toTarget.length();
  var cosHalfFov = Math.cos(this.fovAngle4D * 0.5);

  var inCone = false;
  var clearLOS = false;

  if (dist4D <= this.viewDistance4D) {
    if (dist4D < FW.EPSILON) {
      inCone = true;
      clearLOS = true;
    } else {
      var invDist = 1.0 / dist4D;
      var dotAngle = (
        this._toTarget.x * this._forwardWorld.x +
        this._toTarget.y * this._forwardWorld.y +
        this._toTarget.z * this._forwardWorld.z +
        this._toTarget.w * this._forwardWorld.w
      ) * invDist;

      if (dotAngle >= cosHalfFov) {
        inCone = true;
        clearLOS = true;

        // 4D Raycast Line-of-Sight check across X, Y, Z, W
        if (obstacles && obstacles.length > 0) {
          var hit = this._physics.raycast4D(
            this._eyeWorld,
            this._toTarget,
            dist4D,
            obstacles,
            this.owner
          );
          if (hit && hit.entity !== targetEntity && !hit.entity.collider.isTrigger && hit.distance < dist4D - 0.05) {
            clearLOS = false;
          }
        }
      }
    }
  }

  this.targetInCone = inCone;
  this.hasLineOfSight = clearLOS;

  var prevState = this.state;
  if (clearLOS) {
    var distFactor = 1.0 - (dist4D / Math.max(0.01, this.viewDistance4D)) * 0.45;
    this.awareness = Math.min(1.0, this.awareness + this.gainRate * distFactor * dt);
    this.lastKnownPosition.copy(targetEntity.position);
    this.hasLastKnownPosition = true;
  } else {
    this.awareness = Math.max(0.0, this.awareness - this.decayRate * dt);
  }

  // State machine transitions & event emissions
  if (this.awareness >= this.detectedThreshold) {
    this.state = 'detected';
    if (prevState !== 'detected') {
      this.emit('detected', targetEntity, this.lastKnownPosition);
      if (this.owner.emit) this.owner.emit('detected', targetEntity, this.lastKnownPosition);
    }
  } else if (this.awareness >= this.suspiciousThreshold) {
    if (prevState === 'detected' && !clearLOS) {
      this.state = 'suspicious';
      this.emit('lost', targetEntity, this.lastKnownPosition);
      if (this.owner.emit) this.owner.emit('lost', targetEntity, this.lastKnownPosition);
    } else {
      this.state = 'suspicious';
      if (prevState === 'idle') {
        this.emit('suspicious', targetEntity, this.lastKnownPosition);
        if (this.owner.emit) this.owner.emit('suspicious', targetEntity, this.lastKnownPosition);
      }
    }
  } else {
    if (prevState !== 'idle') {
      this.state = 'idle';
      this.emit('lost', targetEntity, this.lastKnownPosition);
      if (this.owner.emit) this.owner.emit('lost', targetEntity, this.lastKnownPosition);
    } else {
      this.state = 'idle';
    }
  }

  return clearLOS;
};

/**
 * Builds an orthonormal 3-basis `(basisU, basisV, basisW)` orthogonal to `dir4` in 4D Euclidean space (Zero-GC).
 * @private
 */
FW.HyperVisionSensor4D.prototype._buildOrthonormalBasis4D = function (dir4) {
  var fx = dir4.x, fy = dir4.y, fz = dir4.z, fw = dir4.w;

  // Pick a seed vector least aligned with dir4
  var ax = Math.abs(fx), ay = Math.abs(fy), az = Math.abs(fz), aw = Math.abs(fw);
  var ux = 0, uy = 0, uz = 0, uw = 0;
  if (ay <= ax && ay <= az && ay <= aw) uy = 1;
  else if (ax <= az && ax <= aw) ux = 1;
  else if (az <= aw) uz = 1;
  else uw = 1;

  // Gram-Schmidt 1: basisU
  var d1 = ux * fx + uy * fy + uz * fz + uw * fw;
  ux -= d1 * fx; uy -= d1 * fy; uz -= d1 * fz; uw -= d1 * fw;
  var l1 = Math.sqrt(ux * ux + uy * uy + uz * uz + uw * uw) || 1;
  ux /= l1; uy /= l1; uz /= l1; uw /= l1;
  this._basisU.set(ux, uy, uz, uw);

  // Gram-Schmidt 2: basisV
  var vx = 0, vy = 0, vz = 0, vw = 0;
  if (ax <= ay && ax <= az && ax <= aw) vx = 1;
  else if (az <= ay && az <= aw) vz = 1;
  else vw = 1;

  var d2f = vx * fx + vy * fy + vz * fz + vw * fw;
  vx -= d2f * fx; vy -= d2f * fy; vz -= d2f * fz; vw -= d2f * fw;
  var d2u = vx * ux + vy * uy + vz * uz + vw * uw;
  vx -= d2u * ux; vy -= d2u * uy; vz -= d2u * uz; vw -= d2u * uw;
  var l2 = Math.sqrt(vx * vx + vy * vy + vz * vz + vw * vw);
  if (l2 < 1e-4) {
    vx = 0; vy = 0; vz = 0; vw = 1;
    d2f = vw * fw; vx -= d2f * fx; vy -= d2f * fy; vz -= d2f * fz; vw -= d2f * fw;
    d2u = vx * ux + vy * uy + vz * uz + vw * uw;
    vx -= d2u * ux; vy -= d2u * uy; vz -= d2u * uz; vw -= d2u * uw;
    l2 = Math.sqrt(vx * vx + vy * vy + vz * vz + vw * vw) || 1;
  }
  vx /= l2; vy /= l2; vz /= l2; vw /= l2;
  this._basisV.set(vx, vy, vz, vw);

  // 4D Hodge Dual / Cross Product of (dir4, basisU, basisV) -> exact orthogonal 4th unit vector basisW
  var wx =  (fy * (uz * vw - uw * vz) - fz * (uy * vw - uw * vy) + fw * (uy * vz - uz * vy));
  var wy = -(fx * (uz * vw - uw * vz) - fz * (ux * vw - uw * vx) + fw * (ux * vz - uz * vx));
  var wz =  (fx * (uy * vw - uw * vy) - fy * (ux * vw - uw * vx) + fw * (ux * vy - uy * vx));
  var ww = -(fx * (uy * vz - uz * vy) - fy * (ux * vz - uz * vx) + fz * (ux * vy - uy * vx));
  var l3 = Math.sqrt(wx * wx + wy * wy + wz * wz + ww * ww) || 1;
  this._basisW.set(wx / l3, wy / l3, wz / l3, ww / l3);
};

/**
 * Renders the real-time 3D cross-section (W-slice) of this 4D hyper-cone intersected by
 * the camera's active W-hyperplane (`camera.position.w`) in Zero-GC:
 * - Green: idle (`state === 'idle'`)
 * - Yellow: suspicious (`state === 'suspicious'`)
 * - Red: detected (`state === 'detected'`)
 * @param {FW.Renderer4D} renderer
 * @param {FW.Camera4D} camera
 */
FW.HyperVisionSensor4D.prototype.render = function (renderer, camera) {
  if (!renderer || renderer.contextLost || !this.visible || !this.owner || !camera) return;

  var rotMat = this.owner.getRotationMatrix();
  rotMat.transformVector4(this.eyeOffset, this._eyeWorld);
  this._eyeWorld.add(this.owner.position);
  rotMat.transformVector4(this.localForward, this._forwardWorld).normalize();

  var camW = camera.getEffectivePosition().w;
  var deltaW = camW - this._eyeWorld.w;
  var maxDist = this.viewDistance4D;
  var tanHalf = Math.tan(this.fovAngle4D * 0.5);

  // Quick 4D hyper-cone W-reach cull
  var maxReachW = maxDist * Math.sqrt(1.0 + tanHalf * tanHalf);
  if (Math.abs(deltaW) > maxReachW) return;

  // Color coding by stealth awareness state
  var rC, gC, bC;
  if (this.state === 'detected') {
    rC = 1.0; gC = 0.16; bC = 0.22;
  } else if (this.state === 'suspicious') {
    rC = 1.0; gC = 0.84; bC = 0.12;
  } else {
    rC = 0.18; gC = 0.95; bC = 0.48;
  }

  this._buildOrthonormalBasis4D(this._forwardWorld);
  var bu = this._basisU;
  var bv = this._basisV;
  var bw = this._basisW;
  var fw = this._forwardWorld;

  var out = this._lineBuffer;
  var vertCount = 0;
  var maxVerts = (out.length / 7) | 0;
  var rings = this.sliceRings;
  var segs = this.sliceSegments;
  var twoPi = Math.PI * 2;

  var firstRingValid = false;
  var lastRingValid = false;
  var firstRingCenter = this._ringCenter;

  for (var ri = 1; ri <= rings; ri++) {
    var t = ri / rings;
    var axisDist = t * maxDist;
    var coneRadius = axisDist * tanHalf;
    if (coneRadius < 1e-4) continue;

    // 3-sphere S^2 cross-section at axial distance `axisDist` has center C(t) = eye + fw * axisDist
    var cx = this._eyeWorld.x + fw.x * axisDist;
    var cy = this._eyeWorld.y + fw.y * axisDist;
    var cz = this._eyeWorld.z + fw.z * axisDist;
    var cw = this._eyeWorld.w + fw.w * axisDist;

    // Intersect the 2-sphere S^2(C(t), coneRadius) in span(bu, bv, bw) with hyperplane W = camW
    var remW = camW - cw;
    var planeLen = Math.sqrt(bu.w * bu.w + bv.w * bv.w + bw.w * bw.w);
    if (planeLen < 1e-5) {
      if (Math.abs(remW) > 0.15) continue;
    }

    var hDist = planeLen >= 1e-5 ? (remW / planeLen) : 0.0;
    if (Math.abs(hDist) >= coneRadius) continue;

    // Effective 3D slice circle radius r_slice = sqrt(R^2 - hDist^2)
    var sliceRadius = Math.sqrt(Math.max(0.0, coneRadius * coneRadius - hDist * hDist));
    var alpha = (1.0 - t * 0.45) * (0.35 + 0.55 * (sliceRadius / coneRadius));

    // Construct two orthogonal unit vectors e1, e2 inside span(bu, bv, bw) with zero W component
    var n0x = bu.w, n0y = bv.w, n0z = bw.w;
    var invPL = planeLen >= 1e-5 ? (1.0 / planeLen) : 0.0;
    n0x *= invPL; n0y *= invPL; n0z *= invPL;

    // Center offset on S^2 toward W = camW
    var offScale = hDist;
    var scx = cx + (n0x * bu.x + n0y * bv.x + n0z * bw.x) * offScale;
    var scy = cy + (n0x * bu.y + n0y * bv.y + n0z * bw.y) * offScale;
    var scz = cz + (n0x * bu.z + n0y * bv.z + n0z * bw.z) * offScale;

    if (!firstRingValid) {
      firstRingValid = true;
      firstRingCenter.set(scx, scy, scz, camW);
    }
    lastRingValid = true;

    // Tangent basis (t1, t2) orthogonal to (n0x, n0y, n0z) in 3D coefficient space
    var t1x = -n0y, t1y = n0x, t1z = 0;
    var t1Len = Math.sqrt(t1x * t1x + t1y * t1y + t1z * t1z);
    if (t1Len < 1e-4) {
      t1x = 0; t1y = -n0z; t1z = n0y;
      t1Len = Math.sqrt(t1y * t1y + t1z * t1z) || 1;
    }
    t1x /= t1Len; t1y /= t1Len; t1z /= t1Len;

    var t2x = n0y * t1z - n0z * t1y;
    var t2y = n0z * t1x - n0x * t1z;
    var t2z = n0x * t1y - n0y * t1x;

    // Map coefficients back to 3D world space
    var e1x = (t1x * bu.x + t1y * bv.x + t1z * bw.x) * sliceRadius;
    var e1y = (t1x * bu.y + t1y * bv.y + t1z * bw.y) * sliceRadius;
    var e1z = (t1x * bu.z + t1y * bv.z + t1z * bw.z) * sliceRadius;

    var e2x = (t2x * bu.x + t2y * bv.x + t2z * bw.x) * sliceRadius;
    var e2y = (t2x * bu.y + t2y * bv.y + t2z * bw.y) * sliceRadius;
    var e2z = (t2x * bu.z + t2y * bv.z + t2z * bw.z) * sliceRadius;

    for (var si = 0; si < segs; si++) {
      if (vertCount + 2 > maxVerts) break;
      var a0 = (si / segs) * twoPi;
      var a1 = ((si + 1) / segs) * twoPi;
      var c0 = Math.cos(a0), s0 = Math.sin(a0);
      var c1 = Math.cos(a1), s1 = Math.sin(a1);

      var p0x = scx + e1x * c0 + e2x * s0;
      var p0y = scy + e1y * c0 + e2y * s0;
      var p0z = scz + e1z * c0 + e2z * s0;

      var p1x = scx + e1x * c1 + e2x * s1;
      var p1y = scy + e1y * c1 + e2y * s1;
      var p1z = scz + e1z * c1 + e2z * s1;

      var b = vertCount * 7;
      out[b] = p0x; out[b + 1] = p0y; out[b + 2] = p0z;
      out[b + 3] = rC; out[b + 4] = gC; out[b + 5] = bC; out[b + 6] = alpha;

      out[b + 7] = p1x; out[b + 8] = p1y; out[b + 9] = p1z;
      out[b + 10] = rC; out[b + 11] = gC; out[b + 12] = bC; out[b + 13] = alpha;
      vertCount += 2;

      // Connect outer ring back to apex/entry point with longitudinal hyper-cone rays
      if (ri === rings && (si % 2 === 0) && vertCount + 2 <= maxVerts) {
        var bRay = vertCount * 7;
        out[bRay] = firstRingCenter.x; out[bRay + 1] = firstRingCenter.y; out[bRay + 2] = firstRingCenter.z;
        out[bRay + 3] = rC; out[bRay + 4] = gC; out[bRay + 5] = bC; out[bRay + 6] = alpha * 0.65;

        out[bRay + 7] = p0x; out[bRay + 8] = p0y; out[bRay + 9] = p0z;
        out[bRay + 10] = rC; out[bRay + 11] = gC; out[bRay + 12] = bC; out[bRay + 13] = alpha * 0.45;
        vertCount += 2;
      }
    }
  }

  if (lastRingValid && vertCount > 0) {
    renderer.renderLines(out, vertCount, camera, true);
  }
};

// Hook Fracture4D.update into Scene4D.prototype.onUpdate while preserving all existing behavior
var _BaseSceneUpdateCh21 = FW.Scene4D.prototype.onUpdate;
FW.Scene4D.prototype.onUpdate = function (dt, game) {
  FW.Fracture4D.update(dt);
  _BaseSceneUpdateCh21.call(this, dt, game);
};

// ============================================================================
// 23. 4D BITMAP FONT, BILLBOARD TEXT & 4D SCREEN/WORLD UI SYSTEM (ZERO-GC)
// ============================================================================

/**
 * Procedural 5x7 Pixel/Bitmap Font Atlas Generator & Glyph Mapper (`FW.BitmapFont4D`).
 * Generates a crisp WebGL texture atlas (RGBA) on an offscreen `<canvas>` (or procedural
 * fallback) supporting ASCII printable characters, Japanese Hiragana/Katakana/Kanji
 * fallback rendering, and customizable glyph metrics without external image files.
 * @class
 * @param {Object} [options]
 */
FW.BitmapFont4D = function BitmapFont4D(options) {
  var opts = options || {};
  this.cellSize = opts.cellSize !== undefined ? opts.cellSize : 32;
  this.cols = opts.cols !== undefined ? opts.cols : 16;
  this.rows = opts.rows !== undefined ? opts.rows : 8;
  this.fontFamily = opts.fontFamily || 'monospace, "Noto Sans JP", "Yu Gothic", sans-serif';
  this.fontWeight = opts.fontWeight || '700';
  this.charset = opts.charset || (
    ' !"#$%&\'()*+,-./0123456789:;<=>?@' +
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`' +
    'abcdefghijklmnopqrstuvwxyz{|}~' +
    'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンー・'
  );

  this._canvas = null;
  this._ctx = null;
  this._texture = null;
  this._gl = null;
  this._glyphMap = Object.create(null);

  this._buildAtlas();
};

/**
 * Builds the 2D canvas glyph atlas and precomputes normalized UV rectangles per character.
 * @private
 */
FW.BitmapFont4D.prototype._buildAtlas = function () {
  var totalCells = this.cols * this.rows;
  var width = this.cols * this.cellSize;
  var height = this.rows * this.cellSize;

  if (typeof document !== 'undefined' && document.createElement) {
    var canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    var ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var fontPx = Math.floor(this.cellSize * 0.72);
      ctx.font = this.fontWeight + ' ' + fontPx + 'px ' + this.fontFamily;

      for (var i = 0; i < totalCells; i++) {
        var ch = i < this.charset.length ? this.charset.charAt(i) : ' ';
        var col = i % this.cols;
        var row = (i / this.cols) | 0;
        var cx = col * this.cellSize + this.cellSize * 0.5;
        var cy = row * this.cellSize + this.cellSize * 0.52;

        ctx.fillText(ch, cx, cy);

        var pad = 0.04;
        this._glyphMap[ch] = {
          u0: (col + pad) / this.cols,
          v0: (row + pad) / this.rows,
          u1: (col + 1 - pad) / this.cols,
          v1: (row + 1 - pad) / this.rows,
          advance: ch === ' ' ? 0.55 : 0.68
        };
      }

      this._canvas = canvas;
      this._ctx = ctx;
    }
  }

  // Fallback glyph metrics if offscreen canvas is unavailable
  var fallback = { u0: 0.02, v0: 0.02, u1: 0.98, v1: 0.98, advance: 0.65 };
  this._fallbackGlyph = fallback;
};

/**
 * Looks up glyph UV metrics for a single character.
 * @param {string} ch
 * @returns {{u0:number, v0:number, u1:number, v1:number, advance:number}}
 */
FW.BitmapFont4D.prototype.getGlyph = function (ch) {
  return this._glyphMap[ch] || this._fallbackGlyph;
};

/**
 * Uploads or returns a cached WebGLTexture for the bitmap font atlas.
 * @param {WebGLRenderingContext} gl
 * @returns {WebGLTexture|null}
 */
FW.BitmapFont4D.prototype.getTexture = function (gl) {
  if (!gl || !this._canvas) return null;
  if (this._texture && this._gl === gl) return this._texture;

  var tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this._canvas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D, null);

  this._texture = tex;
  this._gl = gl;
  return tex;
};

/**
 * 4D Spatial Billboard Text Label (`FW.BillboardText4D`).
 * Positions text in 4D space `(x, y, z, w)` with W-hyperplane falloff/visibility,
 * projects onto camera screen space or renders via 2D/WebGL overlay in Zero-GC.
 * @class
 * @param {string} text
 * @param {FW.Vector4} [position4]
 * @param {Object} [options]
 */
FW.BillboardText4D = function BillboardText4D(text, position4, options) {
  var opts = options || {};
  this.text = text !== undefined ? String(text) : '';
  this.position = position4 ? position4.clone() : new FW.Vector4(0, 1.5, 0, 0);
  this.color = opts.color || '#ffffff';
  this.backgroundColor = opts.backgroundColor || 'rgba(8, 14, 28, 0.72)';
  this.borderColor = opts.borderColor || 'rgba(110, 215, 255, 0.45)';
  this.fontSizePx = opts.fontSizePx !== undefined ? opts.fontSizePx : 16;
  this.fontFamily = opts.fontFamily || 'monospace, "Noto Sans JP", sans-serif';
  this.wRange = opts.wRange !== undefined ? opts.wRange : 3.5;
  this.scaleDistance = opts.scaleDistance !== undefined ? opts.scaleDistance : 10.0;
  this.minScale = opts.minScale !== undefined ? opts.minScale : 0.45;
  this.maxScale = opts.maxScale !== undefined ? opts.maxScale : 1.65;
  this.visible = opts.visible !== undefined ? !!opts.visible : true;
  this.showWIndicator = opts.showWIndicator !== undefined ? !!opts.showWIndicator : true;

  // Zero-GC scratch vector
  this._rel = new FW.Vector4();
};

FW.BillboardText4D.prototype.setText = function (newText) {
  this.text = String(newText);
  return this;
};

FW.BillboardText4D.prototype.setPosition4 = function (x, y, z, w) {
  this.position.set(x, y, z, w !== undefined ? w : this.position.w);
  return this;
};

/**
 * Projects 4D world position through camera & W-slice falloff to 2D viewport coordinates (Zero-GC).
 * @param {FW.Camera4D} camera
 * @param {number} viewportWidth
 * @param {number} viewportHeight
 * @param {Object} out { visible, sx, sy, alpha, scale, dw }
 * @returns {boolean}
 */
FW.BillboardText4D.prototype.projectToScreen = function (camera, viewportWidth, viewportHeight, out) {
  if (!this.visible || !camera || !this.text) {
    out.visible = false;
    return false;
  }

  var camPos = camera.getEffectivePosition();
  var dw = this.position.w - camPos.w;
  var absDw = Math.abs(dw);
  if (absDw > this.wRange) {
    out.visible = false;
    return false;
  }

  var wAlpha = 1.0 - (absDw / Math.max(0.001, this.wRange));
  wAlpha = Math.max(0.0, Math.min(1.0, wAlpha * wAlpha));

  this._rel.copy(this.position).sub(camPos);
  var dist3D = Math.sqrt(this._rel.x * this._rel.x + this._rel.y * this._rel.y + this._rel.z * this._rel.z);
  if (dist3D < 0.05) dist3D = 0.05;

  // Simple camera-facing projection aligned with camera yaw/pitch
  var yaw = camera.rotation ? camera.rotation.xz : 0;
  var pitch = camera.rotation ? camera.rotation.yz : 0;
  var cy = Math.cos(-yaw), sy = Math.sin(-yaw);
  var rx = this._rel.x * cy - this._rel.z * sy;
  var rz0 = this._rel.x * sy + this._rel.z * cy;

  var cp = Math.cos(-pitch), sp = Math.sin(-pitch);
  var ry = this._rel.y * cp - rz0 * sp;
  var rz = this._rel.y * sp + rz0 * cp;

  // In Fourworld.js, forward is -Z
  if (rz >= -0.05) {
    out.visible = false;
    return false;
  }

  var depth = -rz;
  var fovRad = (camera.fov || 60) * Math.PI / 180;
  var tanHalf = Math.tan(fovRad * 0.5);
  var aspect = viewportWidth / Math.max(1, viewportHeight);

  var ndcX = (rx / (depth * tanHalf * aspect));
  var ndcY = (ry / (depth * tanHalf));

  if (ndcX < -1.35 || ndcX > 1.35 || ndcY < -1.35 || ndcY > 1.35) {
    out.visible = false;
    return false;
  }

  var distScale = this.scaleDistance / Math.max(1.0, depth);
  distScale = Math.max(this.minScale, Math.min(this.maxScale, distScale));

  out.visible = true;
  out.sx = (ndcX * 0.5 + 0.5) * viewportWidth;
  out.sy = (-ndcY * 0.5 + 0.5) * viewportHeight;
  out.alpha = wAlpha;
  out.scale = distScale;
  out.dw = dw;
  return true;
};

/**
 * 4D UI Manager (`FW.UI4D`).
 * Manages 4D spatial billboard labels, W-axis hyperplane slice HUD indicators,
 * and lightweight interactive 2D HUD widgets over the WebGL canvas with zero
 * per-frame heap allocations during render loops.
 * @class
 * @param {Object} [options]
 */
FW.UI4D = function UI4D(options) {
  var opts = options || {};
  this.font = opts.font || new FW.BitmapFont4D(opts.fontOptions);
  this.billboards = [];
  this.widgets = [];
  this.showWHud = opts.showWHud !== undefined ? !!opts.showWHud : true;
  this.wHudTitle = opts.wHudTitle || 'W-HYPERPLANE SLICE';
  this.wMin = opts.wMin !== undefined ? opts.wMin : -10.0;
  this.wMax = opts.wMax !== undefined ? opts.wMax : 10.0;
  this.accentColor = opts.accentColor || '#38bdf8';

  this._overlayCanvas = null;
  this._overlayCtx = null;
  this._projScratch = { visible: false, sx: 0, sy: 0, alpha: 1, scale: 1, dw: 0 };
  this._pointerX = -1;
  this._pointerY = -1;
  this._pointerDown = false;
  this._boundOnPointerMove = null;
  this._boundOnPointerDown = null;
  this._boundOnPointerUp = null;
  this._attachedElement = null;
};

/**
 * Adds a 4D spatial billboard text label.
 * @param {FW.BillboardText4D} billboard
 * @returns {FW.BillboardText4D}
 */
FW.UI4D.prototype.addBillboard = function (billboard) {
  if (billboard && this.billboards.indexOf(billboard) === -1) {
    this.billboards.push(billboard);
  }
  return billboard;
};

/**
 * Removes a 4D spatial billboard text label.
 * @param {FW.BillboardText4D} billboard
 */
FW.UI4D.prototype.removeBillboard = function (billboard) {
  var idx = this.billboards.indexOf(billboard);
  if (idx !== -1) this.billboards.splice(idx, 1);
};

/**
 * Creates and registers an interactive 2D HUD widget (`button`, `label`, `bar`).
 * @param {Object} cfg
 * @returns {Object} Widget descriptor
 */
FW.UI4D.prototype.addWidget = function (cfg) {
  var w = {
    id: cfg.id || ('widget_' + this.widgets.length),
    type: cfg.type || 'label', // 'label' | 'button' | 'bar'
    x: cfg.x !== undefined ? cfg.x : 16,
    y: cfg.y !== undefined ? cfg.y : 16,
    width: cfg.width !== undefined ? cfg.width : 160,
    height: cfg.height !== undefined ? cfg.height : 36,
    text: cfg.text !== undefined ? String(cfg.text) : '',
    value: cfg.value !== undefined ? cfg.value : 1.0, // 0..1 for 'bar'
    color: cfg.color || '#f8fafc',
    bgColor: cfg.bgColor || 'rgba(15, 23, 42, 0.78)',
    borderColor: cfg.borderColor || 'rgba(56, 189, 248, 0.5)',
    fillColor: cfg.fillColor || '#38bdf8',
    visible: cfg.visible !== undefined ? !!cfg.visible : true,
    onClick: cfg.onClick || null,
    _hovered: false
  };
  this.widgets.push(w);
  return w;
};

/**
 * Attaches pointer hit-testing listeners to a target DOM element for interactive widgets.
 * @param {HTMLElement} domElement
 */
FW.UI4D.prototype.attachPointer = function (domElement) {
  if (!domElement || this._attachedElement === domElement) return;
  this.detachPointer();
  var self = this;

  this._boundOnPointerMove = function (e) {
    var rect = domElement.getBoundingClientRect();
    self._pointerX = e.clientX - rect.left;
    self._pointerY = e.clientY - rect.top;
    for (var i = 0; i < self.widgets.length; i++) {
      var w = self.widgets[i];
      if (!w.visible) { w._hovered = false; continue; }
      w._hovered = (
        self._pointerX >= w.x && self._pointerX <= w.x + w.width &&
        self._pointerY >= w.y && self._pointerY <= w.y + w.height
      );
    }
  };

  this._boundOnPointerDown = function (e) {
    var rect = domElement.getBoundingClientRect();
    var px = e.clientX - rect.left;
    var py = e.clientY - rect.top;
    self._pointerX = px;
    self._pointerY = py;
    self._pointerDown = true;

    for (var i = self.widgets.length - 1; i >= 0; i--) {
      var w = self.widgets[i];
      if (!w.visible || w.type !== 'button') continue;
      if (px >= w.x && px <= w.x + w.width && py >= w.y && py <= w.y + w.height) {
        if (typeof w.onClick === 'function') w.onClick(w);
        break;
      }
    }
  };

  this._boundOnPointerUp = function () {
    self._pointerDown = false;
  };

  domElement.addEventListener('pointermove', this._boundOnPointerMove);
  domElement.addEventListener('pointerdown', this._boundOnPointerDown);
  window.addEventListener('pointerup', this._boundOnPointerUp);
  this._attachedElement = domElement;
};

/**
 * Detaches pointer event listeners.
 */
FW.UI4D.prototype.detachPointer = function () {
  if (!this._attachedElement) return;
  this._attachedElement.removeEventListener('pointermove', this._boundOnPointerMove);
  this._attachedElement.removeEventListener('pointerdown', this._boundOnPointerDown);
  window.removeEventListener('pointerup', this._boundOnPointerUp);
  this._attachedElement = null;
};

/**
 * Ensures an internal 2D overlay canvas matches the WebGL renderer canvas dimensions.
 * @private
 */
FW.UI4D.prototype._ensureOverlay = function (renderer) {
  if (!renderer || !renderer.canvas || typeof document === 'undefined') return null;
  var glCanvas = renderer.canvas;
  var parent = glCanvas.parentElement;
  if (!parent) return null;

  if (!this._overlayCanvas) {
    var ov = document.createElement('canvas');
    ov.style.position = 'absolute';
    ov.style.left = '0';
    ov.style.top = '0';
    ov.style.width = '100%';
    ov.style.height = '100%';
    ov.style.pointerEvents = 'none';
    ov.style.zIndex = '5';
    if (getComputedStyle(parent).position === 'static') {
      parent.style.position = 'relative';
    }
    parent.appendChild(ov);
    this._overlayCanvas = ov;
    this._overlayCtx = ov.getContext('2d');
    this.attachPointer(parent);
  }

  var cssW = glCanvas.clientWidth || glCanvas.width || 640;
  var cssH = glCanvas.clientHeight || glCanvas.height || 360;
  var dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? Math.min(2, window.devicePixelRatio) : 1;
  var targetW = Math.max(1, Math.round(cssW * dpr));
  var targetH = Math.max(1, Math.round(cssH * dpr));

  if (this._overlayCanvas.width !== targetW || this._overlayCanvas.height !== targetH) {
    this._overlayCanvas.width = targetW;
    this._overlayCanvas.height = targetH;
  }

  if (this._overlayCtx) {
    this._overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  return { ctx: this._overlayCtx, width: cssW, height: cssH };
};

/**
 * Renders all 4D spatial billboard labels, W-hyperplane HUD bar, and interactive 2D widgets.
 * @param {FW.Renderer4D} renderer
 * @param {FW.Camera4D} camera
 */
FW.UI4D.prototype.render = function (renderer, camera) {
  var surf = this._ensureOverlay(renderer);
  if (!surf || !surf.ctx) return;
  var ctx = surf.ctx;
  var w = surf.width;
  var h = surf.height;

  ctx.clearRect(0, 0, w, h);

  // 1) Render 4D Spatial Billboard Labels
  for (var i = 0; i < this.billboards.length; i++) {
    var bb = this.billboards[i];
    if (!bb.projectToScreen(camera, w, h, this._projScratch)) continue;
    var p = this._projScratch;

    ctx.save();
    ctx.globalAlpha = p.alpha;
    var pxSize = Math.max(10, Math.round(bb.fontSizePx * p.scale));
    ctx.font = '600 ' + pxSize + 'px ' + bb.fontFamily;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    var labelStr = bb.text;
    if (bb.showWIndicator) {
      var sign = p.dw >= 0 ? '+' : '';
      labelStr += ' [ΔW:' + sign + p.dw.toFixed(1) + ']';
    }

    var metrics = ctx.measureText(labelStr);
    var boxW = metrics.width + pxSize * 0.9;
    var boxH = pxSize * 1.55;
    var bx = p.sx - boxW * 0.5;
    var by = p.sy - boxH * 0.5;

    ctx.fillStyle = bb.backgroundColor;
    ctx.strokeStyle = bb.borderColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(bx, by, boxW, boxH, 5);
    } else {
      ctx.rect(bx, by, boxW, boxH);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = bb.color;
    ctx.fillText(labelStr, p.sx, p.sy);
    ctx.restore();
  }

  // 2) Render W-Axis Hyperplane Slice Indicator HUD
  if (this.showWHud && camera) {
    var camW = camera.getEffectivePosition().w;
    var span = Math.max(0.01, this.wMax - this.wMin);
    var normW = Math.max(0.0, Math.min(1.0, (camW - this.wMin) / span));

    var hudW = Math.min(220, w - 32);
    var hudH = 44;
    var hx = w - hudW - 16;
    var hy = 16;

    ctx.save();
    ctx.fillStyle = 'rgba(8, 15, 30, 0.82)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(hx, hy, hudW, hudH, 6);
    else ctx.rect(hx, hy, hudW, hudH);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#bae6fd';
    ctx.font = '700 11px monospace, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(this.wHudTitle + ': W = ' + camW.toFixed(2), hx + 10, hy + 7);

    // Track bar
    var trackX = hx + 10;
    var trackY = hy + 24;
    var trackW = hudW - 20;
    var trackH = 8;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.fillRect(trackX, trackY, trackW, trackH);

    // Active slice marker
    var markerX = trackX + normW * trackW;
    ctx.fillStyle = this.accentColor;
    ctx.fillRect(trackX, trackY, Math.max(3, normW * trackW), trackH);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(markerX - 2, trackY - 2, 4, trackH + 4);
    ctx.restore();
  }

  // 3) Render Interactive / Status 2D Widgets
  for (var j = 0; j < this.widgets.length; j++) {
    var wg = this.widgets[j];
    if (!wg.visible) continue;

    ctx.save();
    ctx.fillStyle = wg._hovered && wg.type === 'button' ? 'rgba(30, 58, 95, 0.92)' : wg.bgColor;
    ctx.strokeStyle = wg._hovered ? '#7dd3fc' : wg.borderColor;
    ctx.lineWidth = wg._hovered ? 1.5 : 1;

    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(wg.x, wg.y, wg.width, wg.height, 6);
    else ctx.rect(wg.x, wg.y, wg.width, wg.height);
    ctx.fill();
    ctx.stroke();

    if (wg.type === 'bar') {
      var pad = 5;
      var ratio = Math.max(0.0, Math.min(1.0, wg.value));
      ctx.fillStyle = wg.fillColor;
      ctx.fillRect(wg.x + pad, wg.y + wg.height - 10, (wg.width - pad * 2) * ratio, 5);
    }

    ctx.fillStyle = wg.color;
    ctx.font = '600 13px monospace, "Noto Sans JP", sans-serif';
    ctx.textAlign = wg.type === 'button' ? 'center' : 'left';
    ctx.textBaseline = 'middle';
    var tx = wg.type === 'button' ? (wg.x + wg.width * 0.5) : (wg.x + 10);
    var ty = wg.type === 'bar' ? (wg.y + wg.height * 0.42) : (wg.y + wg.height * 0.5);
    ctx.fillText(wg.text, tx, ty);
    ctx.restore();
  }
};


// ============================================================================
// 24. SCENE4D & RENDERER4D INTEGRATION HOOKS (BACKWARD COMPATIBLE)
// ============================================================================

/**
 * Extends `Scene4D` with `ui`, `vehicles`, and `visionSensors` collections while
 * keeping all existing `Scene4D` properties, physics, particles, and callbacks intact.
 */
var _OrigScene4DConstructor = FW.Scene4D;
FW.Scene4D = function Scene4D(options) {
  _OrigScene4DConstructor.call(this, options);
  var opts = options || {};
  this.ui = opts.ui || null;
  this.vehicles = [];
  this.visionSensors = [];
};
FW.Scene4D.prototype = Object.create(_OrigScene4DConstructor.prototype);
FW.Scene4D.prototype.constructor = FW.Scene4D;

FW.Scene4D.prototype.addVehicle = function (vehicle) {
  if (vehicle && this.vehicles.indexOf(vehicle) === -1) {
    this.vehicles.push(vehicle);
    if (vehicle.entity && this.entities.indexOf(vehicle.entity) === -1) {
      this.addObject(vehicle.entity);
    }
  }
  return vehicle;
};

FW.Scene4D.prototype.addVisionSensor = function (sensor) {
  if (sensor && this.visionSensors.indexOf(sensor) === -1) {
    this.visionSensors.push(sensor);
  }
  return sensor;
};

// Integrate vehicles, visionSensors & UI render hooks without breaking Ch.21 Fracture4D hook
var _PrevSceneOnUpdateCh23 = FW.Scene4D.prototype.onUpdate;
FW.Scene4D.prototype.onUpdate = function (dt, game) {
  if (this.vehicles && this.vehicles.length > 0) {
    var ctx = {
      terrain: this.terrain,
      physics: this.physics || (game && game.physics) || null,
      entities: this.entities
    };
    for (var i = 0; i < this.vehicles.length; i++) {
      this.vehicles[i].update(dt, ctx);
    }
  }
  _PrevSceneOnUpdateCh23.call(this, dt, game);
};

var _OrigSceneRender = FW.Scene4D.prototype.render;
FW.Scene4D.prototype.render = function (renderer, camera) {
  _OrigSceneRender.call(this, renderer, camera);

  if (this.visionSensors && this.visionSensors.length > 0) {
    for (var i = 0; i < this.visionSensors.length; i++) {
      this.visionSensors[i].render(renderer, camera);
    }
  }

  if (this.ui && typeof this.ui.render === 'function') {
    this.ui.render(renderer, camera);
  }
};

// ============================================================================
// 7. UNIVERSAL EXPORTS (ESM + Browser Global + UMD-safe)
// ============================================================================

if (typeof globalThis !== 'undefined') {
  globalThis.FW = FW;
  globalThis.Fourworld = FW;
}
if (typeof window !== 'undefined') {
  window.FW = FW;
  window.Fourworld = FW;
}

export { FW, FW as Fourworld };
export default FW;