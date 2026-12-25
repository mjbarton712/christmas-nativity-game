import * as THREE from 'three';
import { Player } from '../../characters/Player';

export class CameraController {
    private camera: THREE.PerspectiveCamera;
    private player: Player | null;
    private offset: THREE.Vector3;
    private lookAtOffset: THREE.Vector3;
    private smoothness: number;

    constructor(camera: THREE.PerspectiveCamera) {
        this.camera = camera;
        this.player = null;
        // Camera positioned behind and above the player
        this.offset = new THREE.Vector3(0, 4, 6);
        this.lookAtOffset = new THREE.Vector3(0, 1, 0);
        this.smoothness = 5.0;
    }

    public setPlayer(player: Player): void {
        this.player = player;
    }

    public update(deltaTime: number): void {
        if (!this.player) return;

        const playerPos = this.player.getPosition();
        const playerRotation = this.player.getRotation();

        // Calculate desired camera position (rotate offset based on player rotation)
        const rotatedOffset = new THREE.Vector3(
            this.offset.x * Math.cos(playerRotation) - this.offset.z * Math.sin(playerRotation),
            this.offset.y,
            this.offset.x * Math.sin(playerRotation) + this.offset.z * Math.cos(playerRotation)
        );

        const targetPosition = new THREE.Vector3().addVectors(playerPos, rotatedOffset);
        
        // Smoothly move camera to target position
        this.camera.position.lerp(targetPosition, this.smoothness * deltaTime);

        // Look at player with offset
        const lookAtTarget = new THREE.Vector3().addVectors(playerPos, this.lookAtOffset);
        
        // Smooth look-at
        const currentLookAt = new THREE.Vector3();
        this.camera.getWorldDirection(currentLookAt);
        currentLookAt.multiplyScalar(10).add(this.camera.position);
        currentLookAt.lerp(lookAtTarget, this.smoothness * deltaTime);
        
        this.camera.lookAt(lookAtTarget);
    }

    public setOffset(offset: THREE.Vector3): void {
        this.offset.copy(offset);
    }

    public setSmoothness(smoothness: number): void {
        this.smoothness = smoothness;
    }

    public resetToPlayer(): void {
        if (!this.player) return;
        
        const playerPos = this.player.getPosition();
        const playerRotation = this.player.getRotation();
        
        const rotatedOffset = new THREE.Vector3(
            this.offset.x * Math.cos(playerRotation) - this.offset.z * Math.sin(playerRotation),
            this.offset.y,
            this.offset.x * Math.sin(playerRotation) + this.offset.z * Math.cos(playerRotation)
        );

        this.camera.position.copy(new THREE.Vector3().addVectors(playerPos, rotatedOffset));
        this.camera.lookAt(new THREE.Vector3().addVectors(playerPos, this.lookAtOffset));
    }
}
