export class VirtualJoystick {
    private container: HTMLElement;
    private stick: HTMLElement;
    private active: boolean;
    private startX: number;
    private startY: number;
    private currentX: number;
    private currentY: number;
    private maxDistance: number;
    private normalizedX: number;
    private normalizedY: number;

    constructor() {
        this.active = false;
        this.startX = 0;
        this.startY = 0;
        this.currentX = 0;
        this.currentY = 0;
        this.maxDistance = 50;
        this.normalizedX = 0;
        this.normalizedY = 0;

        // Create joystick container
        this.container = document.createElement('div');
        this.container.id = 'virtual-joystick';
        this.container.style.cssText = `
            position: fixed;
            bottom: 80px;
            left: 80px;
            width: 120px;
            height: 120px;
            background: rgba(255, 255, 255, 0.2);
            border: 3px solid rgba(255, 215, 0, 0.5);
            border-radius: 50%;
            display: none;
            z-index: 800;
            touch-action: none;
        `;

        // Create stick
        this.stick = document.createElement('div');
        this.stick.style.cssText = `
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 50px;
            height: 50px;
            background: rgba(255, 215, 0, 0.7);
            border: 2px solid #FFD700;
            border-radius: 50%;
            transition: all 0.1s;
        `;
        this.container.appendChild(this.stick);

        // Only show on touch devices
        if ('ontouchstart' in window) {
            this.container.style.display = 'block';
        }

        document.body.appendChild(this.container);

        this.setupEventListeners();
    }

    private setupEventListeners(): void {
        this.container.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.active = true;
            const rect = this.container.getBoundingClientRect();
            this.startX = rect.left + rect.width / 2;
            this.startY = rect.top + rect.height / 2;
        }, { passive: false });

        document.addEventListener('touchmove', (e) => {
            if (!this.active) return;
            
            const touch = e.touches[0];
            const deltaX = touch.clientX - this.startX;
            const deltaY = touch.clientY - this.startY;
            
            // Limit stick movement
            const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
            const limitedDistance = Math.min(distance, this.maxDistance);
            
            if (distance > 0) {
                this.currentX = (deltaX / distance) * limitedDistance;
                this.currentY = (deltaY / distance) * limitedDistance;
            } else {
                this.currentX = 0;
                this.currentY = 0;
            }
            
            // Update stick position
            this.stick.style.transform = `translate(calc(-50% + ${this.currentX}px), calc(-50% + ${this.currentY}px))`;
            
            // Calculate normalized values (-1 to 1)
            this.normalizedX = this.currentX / this.maxDistance;
            this.normalizedY = this.currentY / this.maxDistance;
        });

        document.addEventListener('touchend', () => {
            if (!this.active) return;
            
            this.active = false;
            this.currentX = 0;
            this.currentY = 0;
            this.normalizedX = 0;
            this.normalizedY = 0;
            
            // Reset stick position
            this.stick.style.transform = 'translate(-50%, -50%)';
        });
    }

    public getInput(): { forward: boolean; backward: boolean; left: boolean; right: boolean } {
        const threshold = 0.3;
        
        return {
            forward: this.normalizedY < -threshold,
            backward: this.normalizedY > threshold,
            left: this.normalizedX < -threshold,
            right: this.normalizedX > threshold
        };
    }

    public isActive(): boolean {
        return this.active;
    }

    public hide(): void {
        this.container.style.display = 'none';
    }

    public show(): void {
        if ('ontouchstart' in window) {
            this.container.style.display = 'block';
        }
    }

    public remove(): void {
        this.container.remove();
    }
}
