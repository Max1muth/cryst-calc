import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CrystalParams, getBasisVectors, getPlaneIntersectionPoints, getPlaneNormal } from '../lib/crystal';

interface CrystalViewerProps {
  params: CrystalParams;
}

export default function CrystalViewer({ params }: CrystalViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    crystalGroup: THREE.Group;
  } | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Initialize Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a0a);

    const camera = new THREE.PerspectiveCamera(
      60,
      containerRef.current.clientWidth / containerRef.current.clientHeight,
      0.1,
      1000
    );
    camera.position.set(8, 8, 8);
    camera.up.set(0, 0, 1);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    containerRef.current.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0xffffff, 0.8);
    pointLight.position.set(10, 10, 10);
    scene.add(pointLight);

    // Grid
    const grid = new THREE.GridHelper(20, 20, 0x333333, 0x222222);
    grid.rotation.x = Math.PI / 2;
    scene.add(grid);

    const crystalGroup = new THREE.Group();
    scene.add(crystalGroup);

    sceneRef.current = { scene, camera, renderer, controls, crystalGroup };

    const animate = () => {
      requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!containerRef.current || !sceneRef.current) return;
      const { camera, renderer } = sceneRef.current;
      camera.aspect = containerRef.current.clientWidth / containerRef.current.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      if (containerRef.current) {
        containerRef.current.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    if (!sceneRef.current) return;
    const { crystalGroup } = sceneRef.current;
    crystalGroup.clear();

    const [v1, v2, v3] = getBasisVectors(params);
    
    // Center the crystal horizontally, but keep it on the Z=0 plane
    const center = new THREE.Vector3().add(v1).add(v2).add(v3).multiplyScalar(0.5);
    const innerGroup = new THREE.Group();
    // We only shift x and y to center it, but keep z=0 as the base
    innerGroup.position.set(-center.x, -center.y, 0);
    crystalGroup.add(innerGroup);

    // Unit Cell Wireframe
    const p = [
      new THREE.Vector3(0, 0, 0), v1, v2, v1.clone().add(v2),
      v3, v1.clone().add(v3), v2.clone().add(v3), v1.clone().add(v2).add(v3)
    ];
    const linePairs = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7];
    const ptsLine: THREE.Vector3[] = [];
    linePairs.forEach(idx => ptsLine.push(p[idx]));
    
    const wireframe = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(ptsLine),
      new THREE.LineBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.4 })
    );
    innerGroup.add(wireframe);

    // Atoms at corners
    const sphereGeom = new THREE.SphereGeometry(0.12, 16, 16);
    const atomMat = new THREE.MeshStandardMaterial({ 
      color: 0xff4444,
      emissive: 0x330000,
      roughness: 0.3,
      metalness: 0.2
    });
    p.forEach(pos => {
      const atom = new THREE.Mesh(sphereGeom, atomMat);
      atom.position.copy(pos);
      innerGroup.add(atom);
    });

    // Axes
    const axisLen = Math.max(params.a, params.b, params.c) * 0.8;
    const axes = [
      { v: v1.clone().normalize().multiplyScalar(axisLen), color: 0xff7777, label: 'a' },
      { v: v2.clone().normalize().multiplyScalar(axisLen), color: 0x7777ff, label: 'b' },
      { v: v3.clone().normalize().multiplyScalar(axisLen), color: 0x77ff77, label: 'c' }
    ];

    const createLabel = (text: string, color: string) => {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.font = 'Bold 80px monospace';
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 64, 64);
      }
      const texture = new THREE.CanvasTexture(canvas);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
      sprite.scale.set(0.8, 0.8, 1);
      return sprite;
    };

    axes.forEach(ax => {
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), ax.v]),
        new THREE.LineBasicMaterial({ color: ax.color, linewidth: 2 })
      );
      innerGroup.add(line);
      
      // Arrow head
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.3, 8),
        new THREE.MeshBasicMaterial({ color: ax.color })
      );
      arrow.position.copy(ax.v);
      arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ax.v.clone().normalize());
      innerGroup.add(arrow);

      // Label
      const lbl = createLabel(ax.label, '#' + new THREE.Color(ax.color).getHexString());
      lbl.position.copy(ax.v.clone().add(ax.v.clone().normalize().multiplyScalar(0.6)));
      innerGroup.add(lbl);
    });

    // Plane (hkl)
    const pts = getPlaneIntersectionPoints(params);
    if (pts.length >= 3) {
      const geom = new THREE.BufferGeometry().setFromPoints(pts);
      const idxs = [];
      for (let i = 1; i < pts.length - 1; i++) {
        idxs.push(0, i, i + 1);
      }
      geom.setIndex(idxs);
      geom.computeVertexNormals();

      const planeMesh = new THREE.Mesh(
        geom,
        new THREE.MeshPhongMaterial({
          color: 0xffff00,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.6,
          shininess: 100
        })
      );
      innerGroup.add(planeMesh);

      const planeEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geom),
        new THREE.LineBasicMaterial({ color: 0xffff00, linewidth: 2 })
      );
      innerGroup.add(planeEdges);

      // Normal Vector
      const normal = getPlaneNormal(params).normalize().multiplyScalar(axisLen * 0.7);
      const normalLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), normal]),
        new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 3 })
      );
      innerGroup.add(normalLine);

      const normalHead = new THREE.Mesh(
        new THREE.ConeGeometry(0.1, 0.4, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      normalHead.position.copy(normal);
      normalHead.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal.clone().normalize());
      innerGroup.add(normalHead);

      // Normal Label
      const nLabel = createLabel('n', '#ffffff');
      nLabel.position.copy(normal.clone().add(normal.clone().normalize().multiplyScalar(0.6)));
      innerGroup.add(nLabel);
    }

  }, [params]);

  return <div ref={containerRef} className="w-full h-full" />;
}
