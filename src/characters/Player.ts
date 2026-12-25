import * as THREE from 'three';

export class Player {
    private mesh: THREE.Group;
    private position: THREE.Vector3;
    private velocity: THREE.Vector3;
    private rotation: number;
    private moveSpeed: number;
    private rotationSpeed: number;
    private isMoving: boolean;

    constructor(startPosition: THREE.Vector3 = new THREE.Vector3(0, 0, 5)) {
        this.position = startPosition.clone();
        this.velocity = new THREE.Vector3();
        this.rotation = 0;
        this.moveSpeed = 3.5;
        this.rotationSpeed = 3.0;
        this.isMoving = false;
        
        this.mesh = this.createPlayerMesh();
        this.mesh.position.copy(this.position);
    }

    private createPlayerMesh(): THREE.Group {
        const group = new THREE.Group();
        
        // Body (simple robe)
        const bodyGeometry = new THREE.CapsuleGeometry(0.3, 1.0, 8, 16);
        const bodyMaterial = new THREE.MeshStandardMaterial({
            color: 0x8B4513, // Brown robe
            roughness: 0.8,
            metalness: 0.1
        });
        const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        body.position.y = 0.8;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);
        
        // Head
        const headGeometry = new THREE.SphereGeometry(0.25, 16, 16);
        const headMaterial = new THREE.MeshStandardMaterial({
            color: 0xFFDBAC,
            roughness: 0.9,
            metalness: 0.0
        });
        const head = new THREE.Mesh(headGeometry, headMaterial);
        head.position.y = 1.6;
        head.castShadow = true;
        head.receiveShadow = true;
        group.add(head);
        
        // Direction indicator (small cone facing forward)
        const indicatorGeometry = new THREE.ConeGeometry(0.15, 0.3, 8);
        const indicatorMaterial = new THREE.MeshStandardMaterial({
            color: 0xFFD700,
            emissive: 0xFFD700,
            emissiveIntensity: 0.3
        });
        const indicator = new THREE.Mesh(indicatorGeometry, indicatorMaterial);
        indicator.position.set(0, 1.0, -0.5);
        indicator.rotation.x = Math.PI / 2;
        group.add(indicator);
        
        return group;
    }

    public update(
        deltaTime: number,
        moveForward: boolean,
        moveBackward: boolean,
        moveLeft: boolean,
        moveRight: boolean
    ): void {
        // Calculate movement direction
        let moveX = 0;
        let moveZ = 0;
        
        if (moveForward) moveZ -= 1;
        if (moveBackward) moveZ += 1;
        if (moveLeft) moveX -= 1;
        if (moveRight) moveX += 1;
        
        // Normalize diagonal movement
        if (moveX !== 0 || moveZ !== 0) {
            const length = Math.sqrt(moveX * moveX + moveZ * moveZ);
            moveX /= length;
            moveZ /= length;
            this.isMoving = true;
        } else {
            this.isMoving = false;
        }
        
        // Apply movement
        if (this.isMoving) {
            this.velocity.x = moveX * this.moveSpeed;
            this.velocity.z = moveZ * this.moveSpeed;
            
            // Update rotation to face movement direction
            const targetRotation = Math.atan2(moveX, moveZ);
            this.rotation = this.lerp(this.rotation, targetRotation, this.rotationSpeed * deltaTime);
            
            // Simple walking animation (bob up and down)
            const bobAmount = Math.sin(Date.now() * 0.01) * 0.05;
            this.mesh.position.y = this.position.y + bobAmount;
        } else {
            this.velocity.x = 0;
            this.velocity.z = 0;
            this.mesh.position.y = this.position.y;
        }
        
        // Update position
        this.position.x += this.velocity.x * deltaTime;
        this.position.z += this.velocity.z * deltaTime;
        
        // Apply boundaries (keep player in reasonable area)
        const boundary = 15;
        this.position.x = Math.max(-boundary, Math.min(boundary, this.position.x));
        this.position.z = Math.max(-boundary, Math.min(boundary, this.position.z));
        
        // Update mesh
        this.mesh.position.x = this.position.x;
        this.mesh.position.z = this.position.z;
        this.mesh.rotation.y = this.rotation;
    }

    private lerp(start: number, end: number, t: number): number {
        // Handle angle wrapping
        let diff = end - start;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        return start + diff * t;
    }

    public getMesh(): THREE.Group {
        return this.mesh;
    }

    public getPosition(): THREE.Vector3 {
        return this.position.clone();
    }

    public setPosition(position: THREE.Vector3): void {
        this.position.copy(position);
        this.mesh.position.copy(position);
    }

    public isPlayerMoving(): boolean {
        return this.isMoving;
    }

    public getRotation(): number {
        return this.rotation;
    }

    // Check distance to a point (for interaction detection)
    public distanceTo(target: THREE.Vector3): number {
        return this.position.distanceTo(target);
    }
}
