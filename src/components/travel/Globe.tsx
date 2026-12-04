"use client";

import { OrbitControls, Stars } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { cn } from "@/lib/utils";

interface GlobeProps {
  trips?: Array<{
    id: string;
    name: string;
    destinations: Array<{
      city: string;
      coordinates: { lat: number; lng: number };
    }>;
  }>;
  interactive?: boolean;
  className?: string;
  fallback?: React.ReactNode;
}

const GlobeView = ({
  trips = [],
  interactive = true,
}: Omit<GlobeProps, "className" | "fallback">) => {
  const { scene, camera, gl } = useThree();
  const globeRef = useRef<THREE.Group | null>(null);
  const animationRef = useRef<number | null>(null);

  // Convert lat/lng to 3D coordinates
  const latLngToVector3 = (lat: number, lng: number, radius: number = 1.02) => {
    // Validate coordinates
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return new THREE.Vector3(0, 0, 0);
    }
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lng + 180) * (Math.PI / 180);
    return new THREE.Vector3(
      -radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
  };

  // Create trip arcs
  useMemo(() => {
    if (!globeRef.current) return;

    // Clear existing arcs
    const existingArcs = globeRef.current.children.filter((child) => child.userData['isArc']);
    existingArcs.forEach((arc) => {
      globeRef.current?.remove(arc);
      if (arc instanceof THREE.Line) {
        arc.geometry.dispose();
        if (Array.isArray(arc.material)) {
          arc.material.forEach((m) => m.dispose());
        } else {
          arc.material.dispose();
        }
      }
    });

    // Add new arcs for each trip
    trips.forEach((trip, tripIndex) => {
      if (trip.destinations.length < 2) return;

      const points: THREE.Vector3[] = [];
      trip.destinations.forEach((dest) => {
        const point = latLngToVector3(dest.coordinates.lat, dest.coordinates.lng);
        if (point && Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.z)) {
          points.push(point);
        }
      });

      // Need at least 4 points for CatmullRomCurve3
      if (points.length < 4) return;

      // Create curved path
      const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", 0.5);
      const curvePoints = curve.getPoints(50);

      if (!curvePoints.length || curvePoints.some(p => !Number.isFinite(p.x))) return;

      const geometry = new THREE.BufferGeometry().setFromPoints(curvePoints);
      const material = new THREE.LineBasicMaterial({
        color: new THREE.Color().setHSL((tripIndex * 0.618) % 1, 0.8, 0.6),
        transparent: true,
        opacity: 0.8,
      });

      const line = new THREE.Line(geometry, material);
      line.userData = { isArc: true, tripId: trip.id };
      globeRef.current?.add(line);

      // Animate drawing
      let progress = 0;
      const animate = () => {
        progress += 0.002;
        if (progress > 1) progress = 0;
        
        const pointCount = Math.max(1, Math.floor(50 * progress));
        const drawnPoints = curve.getPoints(pointCount);
        
        if (drawnPoints.length > 0 && drawnPoints.every(p => Number.isFinite(p.x))) {
          line.geometry.setFromPoints(drawnPoints);
          const positionAttr = line.geometry.attributes['position'];
          if (positionAttr) positionAttr.needsUpdate = true;
        }
        
        animationRef.current = requestAnimationFrame(animate);
      };
      animate();
    });
  }, [trips, latLngToVector3]);

  // Add destination markers
  useMemo(() => {
    if (!globeRef.current) return;

    const existingMarkers = globeRef.current.children.filter((child) => child.userData['isMarker']);
    existingMarkers.forEach((marker) => {
      globeRef.current?.remove(marker);
      if (marker instanceof THREE.Mesh) {
        marker.geometry.dispose();
        if (Array.isArray(marker.material)) {
          marker.material.forEach((m) => m.dispose());
        } else {
          marker.material.dispose();
        }
      }
    });

    trips.forEach((trip, tripIndex) => {
      trip.destinations.forEach((dest) => {
        const position = latLngToVector3(dest.coordinates.lat, dest.coordinates.lng, 1.01);
        
        // Validate position
        if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y) || !Number.isFinite(position.z)) {
          return;
        }

        const geometry = new THREE.SphereGeometry(0.015, 16, 16);
        const material = new THREE.MeshBasicMaterial({
          color: new THREE.Color().setHSL((tripIndex * 0.618) % 1, 0.8, 0.6),
          transparent: true,
          opacity: 1,
        });

        const marker = new THREE.Mesh(geometry, material);
        marker.position.copy(position);
        marker.userData = { isMarker: true, tripId: trip.id, city: dest.city };
        marker.lookAt(0, 0, 0);
        globeRef.current?.add(marker);
      });
    });
  }, [trips, latLngToVector3]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  return (
    <group ref={globeRef}>
      {/* Globe surface - using a simple sphere with earth texture */}
      <mesh>
        <sphereGeometry args={[1, 64, 64]} />
        <meshBasicMaterial
          map={new THREE.TextureLoader().load("https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg")}
          transparent={true}
          opacity={0.9}
        />
      </mesh>

      {/* Atmosphere glow */}
      <mesh>
        <sphereGeometry args={[1.15, 32, 32]} />
        <meshBasicMaterial
          color="#00D4AA"
          transparent={true}
          opacity={0.15}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Stars background */}
      <Stars radius={50} depth={100} count={2000} factor={4} saturation={0} />

      {/* Ambient light */}
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 5, 5]} intensity={1} />
      <directionalLight position={[-5, -5, -5]} intensity={0.5} />
    </group>
  );
};

export function Globe({
  trips = [],
  interactive = true,
  className = "",
  fallback,
}: GlobeProps) {
  return (
    <div className={cn("relative w-full h-full min-h-[400px]", className)}>
      <Canvas
        camera={{ position: [0, 0, 2.5], fov: 40 }}
        gl={{ preserveDrawingBuffer: true, alpha: true }}
        className="w-full h-full"
      >
        <Suspense fallback={fallback || <GlobeFallback />}>
          {interactive ? (
            <OrbitControls
              enablePan={false}
              enableZoom={true}
              enableRotate={true}
              minZoom={1}
              maxZoom={3}
              minPolarAngle={0}
              maxPolarAngle={Math.PI}
            />
          ) : null}
          <GlobeView trips={trips} interactive={interactive} />
        </Suspense>
      </Canvas>
    </div>
  );
}

function GlobeFallback() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-base">
      <svg className="w-16 h-16 text-border" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
    </div>
  );
}

// Static SVG fallback for non-3D contexts
export function StaticGlobe({
  trips = [],
  className = "",
}: { trips?: GlobeProps["trips"]; className?: string }) {
  return (
    <div className={cn("relative w-full aspect-square max-w-md mx-auto", className)}>
      <svg viewBox="0 0 200 200" className="w-full h-full" role="img" aria-label="World map with trip routes">
        <defs>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Base globe circle */}
        <circle cx="100" cy="100" r="95" fill="#0A0A0A" stroke="#1A1A1A" strokeWidth="1" />

        {/* Trip routes as arcs */}
        {trips.map((trip, tripIndex) => {
          if (trip.destinations.length < 2) return null;

          const hue = (tripIndex * 0.618 * 360) % 360;
          const color = `hsl(${hue}, 80%, 60%)`;

          return (
            <g key={trip.id} filter="url(#glow)">
              {trip.destinations.slice(0, -1).map((from, i) => {
                const to = trip.destinations[i + 1];
                if (!to) return null;
                
                const fromPos = latLngToSVG(from.coordinates.lat, from.coordinates.lng);
                const toPos = latLngToSVG(to.coordinates.lat, to.coordinates.lng);

                // Draw curved path
                const midX = (fromPos.x + toPos.x) / 2;
                const midY = (fromPos.y + toPos.y) / 2 - 30; // Curve upward

                return (
                  <path
                    key={`${from.city}-${to.city}`}
                    d={`M${fromPos.x},${fromPos.y} Q${midX},${midY} ${toPos.x},${toPos.y}`}
                    stroke={color}
                    strokeWidth="2"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray="8,4"
                    className="animate-route-draw"
                    style={{ animationDelay: `${i * 0.3}s` }}
                  />
                );
              })}
            </g>
          );
        })}

        {/* Style for animation */}
        <style jsx>{`
          @keyframes draw {
            from { stroke-dashoffset: 100; }
            to { stroke-dashoffset: 0; }
          }
        `}</style>
      </svg>
    </div>
  );
}

function latLngToSVG(lat: number, lng: number) {
  // Simple equirectangular projection
  const x = ((lng + 180) / 360) * 200;
  const y = ((90 - lat) / 180) * 200;
  return { x, y };
}