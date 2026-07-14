const THREE = require('three');

const DIVE_PATH_POINTS = [
  new THREE.Vector3(0, 10, 0),
  new THREE.Vector3(0, 5, 0),
  new THREE.Vector3(0, -10, -5),
  new THREE.Vector3(5, -30, -15),
  new THREE.Vector3(10, -70, -30),
  new THREE.Vector3(-10, -120, -50),
  new THREE.Vector3(0, -180, -80),
  new THREE.Vector3(-15, -250, -120),
  new THREE.Vector3(20, -350, -160),
  new THREE.Vector3(-10, -480, -200),
  new THREE.Vector3(30, -650, -250),
  new THREE.Vector3(-20, -800, -300),
  new THREE.Vector3(0, -1100, -380),
  new THREE.Vector3(15, -1400, -450),
  new THREE.Vector3(0, -1800, -520),
  new THREE.Vector3(0, -2000, -550),
];
const diveCurve = new THREE.CatmullRomCurve3(DIVE_PATH_POINTS, false, 'catmullrom', 0.3);

const LOOK_AT_POINTS = [
  new THREE.Vector3(0, 0, -2),
  new THREE.Vector3(0, -40, -20),
  new THREE.Vector3(0, -140, -60),
  new THREE.Vector3(0, -280, -150),
  new THREE.Vector3(0, -520, -220),
  new THREE.Vector3(5, -850, -320),
  new THREE.Vector3(0, -1450, -480),
  new THREE.Vector3(0, -2050, -580),
];
const lookAtCurve = new THREE.CatmullRomCurve3(LOOK_AT_POINTS, false, 'catmullrom', 0.3);

console.log('Dive:', diveCurve.getPoint(0.72));
console.log('Look:', lookAtCurve.getPoint(0.72));
