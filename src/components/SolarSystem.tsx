"use client";

import * as THREE from "three";
import { useRef, useEffect } from "react";
import path from "path";

interface MoonData {
    size: number;
    distance: number;
    orbitSpeed: number;
}

interface PlanetData {
    name: string;
    size: number;
    distance: number;
    isSun?: boolean;
    texType?: string;
    col1?: string;
    col2?: string;
    speed?: number;
    rotSpeed: number;
    hasRings?: boolean;
    moons?: MoonData[];
}

interface Planet {
    mesh: THREE.Mesh;
    pivot: THREE.Object3D;
    speed: number;
    rotSpeed: number;
    moons?: {
        mesh: THREE.Mesh;
        pivot: THREE.Object3D;
        orbitSpeed: number;
        rotSpeed: number;
    }[];
}

export default function SolarSystem() {


    const mountRef = useRef<HTMLDivElement>(null);


    useEffect(() => {
        const container = mountRef.current;
        if (!container) {
            return;
        }


        const scene = new THREE.Scene();


        const ambientLight = new THREE.AmbientLight(0xffffff, 0.8)
        scene.add(ambientLight);
        const sunLight = new THREE.PointLight(0xffffff, 2, 0);
        sunLight.decay = 0;
        scene.add(sunLight);



        const camera = new THREE.PerspectiveCamera(
            45,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        camera.position.set(0, 60, 140);
        camera.lookAt(0, 0, 0);


        const renderer = new THREE.WebGLRenderer({ antialias: false });
        renderer.setSize(window.innerWidth, window.innerHeight);
        container.appendChild(renderer.domElement);


        // interaction logic

        let isDragging = false;
        let previousMousePosition = { x: 0, y: 0 };
        let cameraAngle = 0;
        let cameraHeight = 60;
        let cameraDistance = 140;


        function updateCameraPosition() {
            camera.position.x = Math.sin(cameraAngle) * cameraDistance;
            camera.position.z = Math.cos(cameraAngle) * cameraDistance;
            camera.position.y = cameraHeight;
            camera.lookAt(0, 0, 0)
        }

        const handleMouseDown = (e: MouseEvent) => {
            isDragging = true;
            previousMousePosition = { x: e.offsetX, y: e.offsetY };
        };

        const handleMouseUp = () => {
            isDragging = false;
        }

        const handleMouseMove = (e: MouseEvent) => {
            if (isDragging) {
                const delataX = e.offsetX - previousMousePosition.x;
                const delataY = e.offsetY - previousMousePosition.y;

                cameraAngle -= delataX * 0.005;
                cameraHeight += delataY * 0.5;
                cameraHeight = Math.max(-100, Math.min(100, cameraHeight));
                updateCameraPosition();
            }
            previousMousePosition = { x: e.offsetX, y: e.offsetY };

        };

        const handleWheel = (e: WheelEvent) => {
            cameraDistance += e.deltaY * 0.1;
            cameraDistance = Math.max(30, Math.min(400, cameraDistance));

            updateCameraPosition();
        }

        renderer.domElement.addEventListener("mousedown",handleMouseDown);
        window.addEventListener("mouseup",handleMouseUp);
        renderer.domElement.addEventListener("mousemove",handleMouseMove);
        renderer.domElement.addEventListener("wheel",handleWheel);


        const handleResize = ()=>{
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth , window.innerHeight);

        }
        window.addEventListener("resize",handleResize);


        // --- Starfield ---
        function createStars() {
            const starGeo = new THREE.BufferGeometry();
            const count = 3000;
            const posArray = new Float32Array(count * 3);
            for (let i = 0; i < count * 3; i++) {
                posArray[i] = (Math.random() - 0.5) * 1000;
            }
            starGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
            const starMat = new THREE.PointsMaterial({ size: 0.7, color: 0xffffff });
            const stars = new THREE.Points(starGeo, starMat);
            scene.add(stars);
        }
        createStars();
        const planets: Planet[] = [];
        function createPlanet(data: PlanetData) {
            const orbitPivot = new THREE.Object3D();
            scene.add(orbitPivot);

            const geometry = new THREE.SphereGeometry(data.size, 32, 32);
            let material;

            if (data.isSun) {
                material = new THREE.MeshBasicMaterial({ map: createPlanetTexture("sun", data.col1 || "#ffcc33", data.col2 || "#ff9900") })
            } else {

                material = new THREE.MeshStandardMaterial({
                    map: createPlanetTexture(data.texType || "noise", data.col1 || "white", data.col2 || "grey"),
                    roughness: 0.8
                });
            }

            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.x = data.distance;
            orbitPivot.add(mesh);


            if (data.hasRings) {
                const ringGeo = new THREE.RingGeometry(data.size * 1.4, data.size * 2.2, 64);
                const ringMat = new THREE.MeshBasicMaterial({
                    color: "0xaa9988",
                    side: THREE.DoubleSide,
                    transparent: true,
                    opacity: 0.6
                });

                const ring = new THREE.Mesh(ringGeo, ringMat);
                ring.rotation.x = Math.PI / 2;
                mesh.add(ring);
            }


            // moons
            const moons: { mesh: THREE.Mesh; pivot: THREE.Object3D; orbitSpeed: number; rotSpeed: number }[] = []

            if (data.moons) {
                data.moons.forEach(moondata => {
                    const mPivot = new THREE.Object3D();
                    mPivot.position.x = data.distance;
                    orbitPivot.add(mPivot);

                    const moonGeo = new THREE.SphereGeometry(moondata.size, 16, 16);
                    const moonMat = new THREE.MeshStandardMaterial({
                        map: createPlanetTexture('noise', '#888888', "#555555")
                    });
                    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
                    moonMesh.position.x = moondata.distance;

                    mPivot.add(moonMesh);

                    moons.push({
                        mesh: moonMesh,
                        pivot: mPivot,
                        orbitSpeed: moondata.orbitSpeed,
                        rotSpeed: 0.05
                    });

                });
            }

            if (!data.isSun) {
                const pathGeo = new THREE.RingGeometry(data.distance - 0.2, data.distance + 0.2, 128);
                const pathMat = new THREE.MeshBasicMaterial({
                    color: "0xffffff", opacity: 0.15, transparent: true,
                    side: THREE.DoubleSide
                });
                const pathMesh = new THREE.Mesh(pathGeo, pathMat);
                pathMesh.rotation.x = Math.PI / 2;
                scene.add(pathMesh);
            }


            return {
                mesh: mesh,
                pivot: orbitPivot || 0,
                speed: data.speed || 0,
                rotSpeed: data.rotSpeed,
                moons: moons
            }





        }
        const sysData: PlanetData[] = [
            // SUN: Brighter fiery yellow/orange
            { name: "Sun", size: 12, distance: 0, isSun: true, rotSpeed: 0.005, col1: "#ffcc33", col2: "#ff9900" },

            // MERCURY: Warmer dusty grey
            { name: "Mercury", size: 2, distance: 20, texType: "noise", col1: "#b8a898", col2: "#8c7c6c", speed: 0.04, rotSpeed: 0.01 },

            // VENUS: Bright golden yellow (hot & cloudy)
            { name: "Venus", size: 3.5, distance: 30, texType: "gas", col1: "#ffd700", col2: "#ffb700", speed: 0.015, rotSpeed: 0.005 },

            // EARTH: Vibrant blue ocean, lush green land
            {
                name: "Earth", size: 3.8, distance: 45, texType: "earth", col1: "#0066ff", col2: "#339933", speed: 0.01, rotSpeed: 0.02,
                moons: [{ size: 0.8, distance: 6, orbitSpeed: 0.05 }]
            },

            // MARS: Rich, rusty orange/red
            {
                name: "Mars", size: 2.5, distance: 60, texType: "noise", col1: "#d14d19", col2: "#a33a12", speed: 0.008, rotSpeed: 0.018,
                moons: [{ size: 0.4, distance: 3.5, orbitSpeed: 0.08 }, { size: 0.5, distance: 5, orbitSpeed: 0.06 }]
            },

            // JUPITER: Creamy beige and warm tan bands
            {
                name: "Jupiter", size: 9, distance: 85, texType: "gas", col1: "#e3d1b5", col2: "#c98b4f", speed: 0.004, rotSpeed: 0.04,
                moons: [{ size: 1.2, distance: 13, orbitSpeed: 0.03 }]
            },

            // SATURN: Golden tan
            { name: "Saturn", size: 7.5, distance: 115, texType: 'gas', col1: '#fcd485', col2: '#ccaa66', speed: 0.002, rotSpeed: 0.038, hasRings: true },

            // URANUS: Bright icy cyan
            { name: "Uranus", size: 5, distance: 140, texType: 'noise', col1: '#00ffff', col2: '#00aaaa', speed: 0.001, rotSpeed: 0.03 },

            // NEPTUNE: Deep, rich blue
            { name: "Neptune", size: 4.8, distance: 160, texType: 'noise', col1: '#3060ff', col2: '#1020a0', speed: 0.0008, rotSpeed: 0.032 }
        ];



        sysData.forEach(planetData => {
            planets.push(createPlanet(planetData))
        })



        let reqId: number;
        function animate() {
            reqId = requestAnimationFrame(animate);

            planets.forEach(p => {
                p.mesh.rotation.y += p.rotSpeed;
                if (p.speed) {
                    p.pivot.rotation.y += p.speed;
                }

                if (p.moons) {
                    p.moons.forEach(m => {
                        m.pivot.rotation.y += m.orbitSpeed;
                    })
                }
            })


            renderer.render(scene, camera);




        }
        animate();



        return () => {

            // cleanning part here 

            cancelAnimationFrame(reqId);
            window.removeEventListener("resize",handleResize);
            window.removeEventListener("mouseup",handleMouseUp);

            if (container){
                renderer.domElement.removeEventListener("mousedown",handleMouseDown);
                renderer.domElement.removeEventListener("mousemove",handleMouseMove);
                renderer.domElement.removeEventListener("wheel",handleWheel);
                container.removeChild(renderer.domElement);

            }

            renderer.dispose();
        }



    }, [])


    return (


        <div ref={mountRef}

            style={{
                width: "100%",
                height: "100%",
                background: "#000"
            }}
        ></div>
    )
}




function createPlanetTexture(type: string, color1: string, color2: string) {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    if (!ctx) return new THREE.Texture();

    ctx.fillStyle = color1;
    ctx.fillRect(0, 0, size, size);

    if (type === "noise") {
        for (let i = 0; i < 400; i++) {
            const x = Math.random() * size;
            const y = Math.random() * size;
            const r = Math.random() * 10 + 2;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fillStyle = color2;
            ctx.globalAlpha = 0.3;
            ctx.fill();
        }
    } else if (type === "gas") {
        const bands = 10;
        const bandHeight = size / bands;
        for (let i = 0; i < bands; i++) {
            ctx.fillStyle = i % 2 === 0 ? color1 : color2;
            ctx.fillRect(0, i * bandHeight, size, bandHeight);
        }
    } else if (type === "earth") {
        ctx.fillStyle = "#1a4d8f";
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 20; i++) {
            ctx.beginPath();
            const cx = Math.random() * size;
            const cy = Math.random() * size;
            const rad = Math.random() * 100 + 50;
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fillStyle = "#2d6e32";
            ctx.fill();
        }
        // Clouds
        for (let i = 0; i < 100; i++) {
            ctx.beginPath();
            ctx.arc(Math.random() * size, Math.random() * size, Math.random() * 30, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(255,255,255,0.4)";
            ctx.fill();
        }
    } else if (type === "sun") {
        ctx.fillStyle = "#ffaa00";
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 500; i++) {
            ctx.beginPath();
            ctx.arc(
                Math.random() * size,
                Math.random() * size,
                Math.random() * 20,
                0,
                Math.PI * 2
            );
            ctx.fillStyle = "rgba(255,200,0,0.5)";
            ctx.fill();
        }
    }

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
}