import * as THREE from 'three';
import { Scene } from './Scene';
import { Mary } from '../characters/Mary';
import { Joseph } from '../characters/Joseph';
import { Player } from '../characters/Player';
import { Dialog } from '../components/ui/Dialog';
import { HUD } from '../components/ui/HUD';
import { Quiz, QUIZ_QUESTIONS } from '../components/ui/Quiz';
import { VirtualJoystick } from '../components/ui/VirtualJoystick';
import { SparkleParticles } from '../components/3d/ParticleSystem';
import { CameraController } from '../components/3d/CameraController';
import { ProgressManager } from '../utils/ProgressManager';
import type { Game } from '../game/Game';
import gsap from 'gsap';

export class MaryJosephScene extends Scene {
    private mary: Mary;
    private joseph: Joseph;
    private player: Player;
    private cameraController: CameraController;
    private dialog: Dialog;
    private hud: HUD;
    private quiz: Quiz;
    private joystick: VirtualJoystick;
    private particles: SparkleParticles;
    private progressManager: ProgressManager;
    private currentSpeaker: Mary | Joseph;
    private dialogueStep: number;
    private ground: THREE.Mesh;
    private currentQuestionIndex: number;
    private interactionRadius: number;
    private canInteract: boolean;
    private nearestNPC: { name: string; distance: number } | null;

    constructor(game: Game) {
        super('MaryJoseph', game);
        
        this.mary = new Mary(new THREE.Vector3(-3, 0, -2));
        this.joseph = new Joseph(new THREE.Vector3(3, 0, -2));
        this.player = new Player(new THREE.Vector3(0, 0, 5));
        this.cameraController = new CameraController(this.camera);
        this.dialog = new Dialog();
        this.hud = new HUD();
        this.quiz = new Quiz();
        this.joystick = new VirtualJoystick();
        this.particles = new SparkleParticles();
        this.progressManager = new ProgressManager();
        this.currentSpeaker = this.mary;
        this.dialogueStep = 0;
        this.currentQuestionIndex = 0;
        this.interactionRadius = 2.5;
        this.canInteract = true;
        this.nearestNPC = null;
        
        // Create enhanced ground with better materials
        const groundGeometry = new THREE.PlaneGeometry(40, 40, 20, 20);
        const groundMaterial = new THREE.MeshStandardMaterial({ 
            color: 0xD2B48C, // Tan desert
            side: THREE.DoubleSide,
            roughness: 0.9,
            metalness: 0.1
        });
        this.ground = new THREE.Mesh(groundGeometry, groundMaterial);
        this.ground.rotation.x = -Math.PI / 2;
        this.ground.receiveShadow = true;
        
        // Add particle system to scene
        this.particles.setPosition(0, 3, 0);
        this.scene.add(this.particles.getMesh());
    }

    private createBoundaryMarkers(): void {
        // Add decorative palm trees/rocks as boundary markers
        const markerPositions = [
            [-12, 0, -12], [12, 0, -12], [-12, 0, 12], [12, 0, 12],
            [0, 0, -15], [0, 0, 15], [-15, 0, 0], [15, 0, 0]
        ];
        
        markerPositions.forEach(pos => {
            const markerGeometry = new THREE.CylinderGeometry(0.3, 0.4, 1.5, 8);
            const markerMaterial = new THREE.MeshStandardMaterial({
                color: 0x8B7355,
                roughness: 0.9
            });
            const marker = new THREE.Mesh(markerGeometry, markerMaterial);
            marker.position.set(pos[0], pos[1] + 0.75, pos[2]);
            marker.castShadow = true;
            marker.receiveShadow = true;
            this.scene.add(marker);
            
            // Add foliage on top
            const foliageGeometry = new THREE.ConeGeometry(0.8, 1.2, 6);
            const foliageMaterial = new THREE.MeshStandardMaterial({
                color: 0x228B22,
                roughness: 0.8
            });
            const foliage = new THREE.Mesh(foliageGeometry, foliageMaterial);
            foliage.position.set(pos[0], pos[1] + 2, pos[2]);
            foliage.castShadow = true;
            this.scene.add(foliage);
        });
    }

    protected onLoad(): void {
        // Add ground, characters, and player to scene
        this.scene.add(this.ground);
        this.scene.add(this.mary.getMesh());
        this.scene.add(this.joseph.getMesh());
        this.scene.add(this.player.getMesh());
        
        // Add boundary markers
        this.createBoundaryMarkers();
        
        // Setup camera controller
        this.cameraController.setPlayer(this.player);
        this.cameraController.resetToPlayer();
        
        // Activate characters
        this.mary.activate();
        this.joseph.activate();
        
        // Setup HUD with movement instructions
        this.hud.setTitle('Mary & Joseph - Free Exploration');
        this.hud.setInstructions('WASD to move | Approach characters to interact | ESC for menu');
        this.hud.show();
        
        // Add interaction hint overlay
        this.createInteractionHint();
    }

    private createInteractionHint(): void {
        const hint = document.createElement('div');
        hint.id = 'interaction-hint';
        hint.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(255, 215, 0, 0.9);
            color: #000;
            padding: 15px 25px;
            border-radius: 10px;
            font-family: 'Georgia', serif;
            font-size: 18px;
            font-weight: bold;
            display: none;
            z-index: 500;
            box-shadow: 0 0 20px rgba(255, 215, 0, 0.5);
            pointer-events: none;
        `;
        document.body.appendChild(hint);
    }

    private updateInteractionHint(): void {
        const hint = document.getElementById('interaction-hint');
        if (!hint) return;
        
        if (this.nearestNPC && this.nearestNPC.distance <= this.interactionRadius) {
            hint.textContent = `Press SPACE/TAP to talk to ${this.nearestNPC.name}`;
            hint.style.display = 'block';
        } else {
            hint.style.display = 'none';
        }
    }

    protected onUnload(): void {
        this.dialog.hide();
        this.hud.hide();
        this.mary.deactivate();
        this.joseph.deactivate();
        this.joystick.remove();
        
        const hint = document.getElementById('interaction-hint');
        if (hint) hint.remove();
    }

    private advanceDialogue(): void {
        console.log('advanceDialogue() called, step:', this.dialogueStep);
        // Alternate between Mary and Joseph
        const speaker = this.dialogueStep % 2 === 0 ? this.mary : this.joseph;
        const text = speaker.getNextDialogue();
        
        console.log('Speaker:', speaker.name, 'Text:', text ? text.substring(0, 30) : 'null');
        
        if (text) {
            this.dialog.show(speaker.name, text, () => {
                console.log('Dialogue callback executed');
                this.dialogueStep++;
                if (this.mary.hasMoreDialogue() || this.joseph.hasMoreDialogue()) {
                    this.advanceDialogue();
                } else {
                    // Mark story as completed
                    this.progressManager.completeStory('MaryJoseph');
                    
                    // Show quiz after dialogue completes
                    setTimeout(() => {
                        this.dialog.hide();
                        this.showQuiz();
                    }, 1000);
                }
            });
        }
    }

    private showQuiz(): void {
        const questions = QUIZ_QUESTIONS.MaryJoseph;
        if (this.currentQuestionIndex < questions.length) {
            const question = questions[this.currentQuestionIndex];
            this.quiz.show(question, (correct) => {
                if (correct) {
                    this.currentQuestionIndex++;
                    if (this.currentQuestionIndex < questions.length) {
                        // Show next question
                        setTimeout(() => {
                            this.quiz.hide();
                            setTimeout(() => this.showQuiz(), 500);
                        }, 1000);
                    } else {
                        // All questions answered correctly
                        this.progressManager.passQuiz('MaryJoseph');
                        setTimeout(() => {
                            this.quiz.hide();
                            this.returnToMenu();
                        }, 2000);
                    }
                } else {
                    // Wrong answer - try again
                    setTimeout(() => {
                        this.quiz.hide();
                        setTimeout(() => this.showQuiz(), 500);
                    }, 2000);
                }
            });
        }
    }

    private returnToMenu(): void {
        gsap.to(this.camera.position, {
            y: 10,
            z: 15,
            duration: 1.5,
            ease: 'power2.in',
            onComplete: () => {
                this.game.getSceneManager().switchScene('MainMenu');
            }
        });
    }

    protected onUpdate(deltaTime: number): void {
        // Get input
        const input = this.game.getInputManager();
        
        // Update player movement (only when not in quiz)
        if (!this.quiz.isShowing()) {
            // Keyboard input
            let moveForward = input.isKeyDown('KeyW') || input.isKeyDown('ArrowUp');
            let moveBackward = input.isKeyDown('KeyS') || input.isKeyDown('ArrowDown');
            let moveLeft = input.isKeyDown('KeyA') || input.isKeyDown('ArrowLeft');
            let moveRight = input.isKeyDown('KeyD') || input.isKeyDown('ArrowRight');
            
            // Virtual joystick input (mobile)
            const joystickInput = this.joystick.getInput();
            moveForward = moveForward || joystickInput.forward;
            moveBackward = moveBackward || joystickInput.backward;
            moveLeft = moveLeft || joystickInput.left;
            moveRight = moveRight || joystickInput.right;
            
            this.player.update(deltaTime, moveForward, moveBackward, moveLeft, moveRight);
            this.cameraController.update(deltaTime);
        }
        
        // Update characters
        this.mary.update(deltaTime);
        this.joseph.update(deltaTime);
        this.particles.update(deltaTime);
        
        // Check distances to NPCs for interaction
        const playerPos = this.player.getPosition();
        const maryPos = this.mary.getMesh().position;
        const josephPos = this.joseph.getMesh().position;
        
        const distanceToMary = playerPos.distanceTo(maryPos);
        const distanceToJoseph = playerPos.distanceTo(josephPos);
        
        // Find nearest NPC
        if (distanceToMary < distanceToJoseph && distanceToMary <= this.interactionRadius) {
            this.nearestNPC = { name: 'Mary', distance: distanceToMary };
            this.currentSpeaker = this.mary;
        } else if (distanceToJoseph <= this.interactionRadius) {
            this.nearestNPC = { name: 'Joseph', distance: distanceToJoseph };
            this.currentSpeaker = this.joseph;
        } else {
            this.nearestNPC = null;
        }
        
        this.updateInteractionHint();
        
        // Handle interaction when near NPC
        const spacePressed = input.isKeyPressed('Space');
        if (spacePressed && this.nearestNPC && this.canInteract && !this.dialog.isShowing() && !this.quiz.isShowing()) {
            this.advanceDialogue();
        }
        
        // Advance dialogue when showing
        if (spacePressed && this.dialog.isShowing() && !this.quiz.isShowing()) {
            this.dialog.advance();
        }
        
        // ESC to return to menu
        if (input.isKeyPressed('Escape')) {
            this.quiz.hide();
            this.game.getSceneManager().switchScene('MainMenu');
        }
    }
}
