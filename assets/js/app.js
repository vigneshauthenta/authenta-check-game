// Swipe fight: You vs AI.
// Timed round — classify as many images as possible before the clock runs out.
// Swipe right / tap REAL / → key = real, swipe left / tap AI / ← key = AI-generated.

const AUTHENTA_ACCURACY = 92;          // % shown as the AI's score on the end screen
const TIMER_OPTIONS = [15, 30];    // seconds, must match the buttons in index.html
const DEFAULT_TIMER = 30;
const FEEDBACK_MS = 450;               // how long the correct/wrong flash stays before the next card
const SWIPE_THRESHOLD = 90;            // px of horizontal drag needed to count as a swipe

class AuthentaGame {
    constructor() {
        this.imageSets = [];
        this.queue = [];               // images waiting to be shown this round
        this.currentImage = null;
        this.currentCard = null;
        this.currentSetIndex = 0;      // set the next round starts from
        this.lastShownSetIndex = 0;    // set of the most recent card shown
        this.nextSetToQueue = 0;       // set that will be appended when the queue runs low
        this.score = 0;
        this.answered = 0;
        this.isRunning = false;
        this.isAnimating = false;
        this.timerSeconds = this.loadTimerSetting();
        this.deadline = 0;
        this.timerFrame = null;

        this.initializeElements();
        if (this.startBtn) this.startBtn.disabled = true;
        this.setupEventListeners();
        this.renderTimerSetting();
        this.loadImageSets();
        this.loadShowcaseImages();
    }

    initializeElements() {
        this.startScreen = document.getElementById('startScreen');
        this.gameScreen = document.getElementById('gameScreen');
        this.endScreen = document.getElementById('endScreen');
        this.startBtn = document.getElementById('startBtn');
        this.startBtnSeconds = document.getElementById('startBtnSeconds');
        this.timerOptions = document.querySelectorAll('.timer-option');
        this.playAgainBtn = document.getElementById('playAgainBtn');
        this.homeBtn = document.getElementById('homeBtn');
        this.imageContainer = document.getElementById('imageContainer');
        this.timerBar = document.getElementById('timerBar');
        this.timerDisplay = document.getElementById('timerDisplay');
        this.timeLeftEl = document.getElementById('timeLeft');
        this.liveScore = document.getElementById('liveScore');
        this.answeredCount = document.getElementById('answeredCount');
        this.finalScore = document.getElementById('finalScore');
        this.scorePercentage = document.getElementById('scorePercentage');
        this.authentaScore = document.getElementById('authentaScore');
        this.verdictText = document.getElementById('verdictText');
        this.realBtn = document.getElementById('realBtn');
        this.aiBtn = document.getElementById('aiBtn');
        this.feedbackIndicator = document.getElementById('feedbackIndicator');
        this.feedbackIcon = document.getElementById('feedbackIcon');
        this.feedbackText = document.getElementById('feedbackText');
        this.homeIconBtn = document.getElementById('homeIconBtn');
    }

    setupEventListeners() {
        this.startBtn.addEventListener('click', () => this.startGame());
        this.playAgainBtn.addEventListener('click', () => this.startGame());
        this.homeBtn.addEventListener('click', () => this.goToHome());
        if (this.homeIconBtn) {
            this.homeIconBtn.addEventListener('click', () => this.goToHome());
        }
        this.realBtn.addEventListener('click', () => this.classifyImage('real'));
        this.aiBtn.addEventListener('click', () => this.classifyImage('ai'));

        this.timerOptions.forEach(option => {
            option.addEventListener('click', () => {
                this.timerSeconds = parseInt(option.dataset.seconds);
                this.saveTimerSetting();
                this.renderTimerSetting();
            });
        });

        document.addEventListener('keydown', (e) => {
            if (!this.isRunning) return;
            if (e.key === 'ArrowRight') this.classifyImage('real');
            if (e.key === 'ArrowLeft') this.classifyImage('ai');
        });
    }

    // ---------- Timer setting ----------

    loadTimerSetting() {
        try {
            const saved = parseInt(localStorage.getItem('timerSeconds'));
            if (TIMER_OPTIONS.includes(saved)) return saved;
        } catch (e) { }
        return DEFAULT_TIMER;
    }

    saveTimerSetting() {
        try {
            localStorage.setItem('timerSeconds', this.timerSeconds.toString());
        } catch (e) { }
    }

    renderTimerSetting() {
        this.timerOptions.forEach(option => {
            const selected = parseInt(option.dataset.seconds) === this.timerSeconds;
            option.classList.toggle('selected', selected);
            option.setAttribute('aria-checked', selected ? 'true' : 'false');
        });
        if (this.startBtnSeconds) this.startBtnSeconds.textContent = this.timerSeconds;
    }

    // ---------- Images ----------

    async loadImageSets() {
        try {
            const response = await fetch('content/image-sets.json');
            if (!response.ok) throw new Error('Failed to load image sets');

            const data = await response.json();
            this.imageSets = data.sets;

            // Load current set index from localStorage or start at 0
            const savedSetIndex = parseInt(localStorage.getItem('currentSetIndex'));
            this.currentSetIndex = savedSetIndex >= 0 && savedSetIndex < this.imageSets.length ? savedSetIndex : 0;

            if (this.imageSets.length > 0 && this.startBtn) {
                this.startBtn.disabled = false;
            }
        } catch (err) {

        }
    }

    // Append the next set (shuffled) to the queue, cycling through all sets
    queueNextSet() {
        const setIndex = this.nextSetToQueue;
        const set = this.imageSets[setIndex];
        this.nextSetToQueue = (setIndex + 1) % this.imageSets.length;
        if (set) this.queue.push(...this.shuffleArray(set.images).map(image => ({ ...image, setIndex })));
    }

    nextImage() {
        if (this.queue.length === 0) this.queueNextSet();
        const image = this.queue.shift();
        if (image) this.lastShownSetIndex = image.setIndex;
        // Warm the cache for the next couple of cards
        if (this.queue.length < 3) this.queueNextSet();
        this.queue.slice(0, 2).forEach(next => { new Image().src = next.path; });
        return image;
    }

    shuffleArray(array) {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    // ---------- Game flow ----------

    startGame() {
        if (!this.imageSets || this.imageSets.length === 0) {
            setTimeout(() => this.startGame(), 100);
            return;
        }

        this.score = 0;
        this.answered = 0;
        this.queue = [];
        this.lastShownSetIndex = this.currentSetIndex;
        this.nextSetToQueue = this.currentSetIndex;
        this.isAnimating = false;
        this.isRunning = true;
        document.body.classList.add('playing');
        this.updateHud();
        this.hideFeedback();

        this.startScreen.classList.add('hidden');
        this.endScreen.classList.add('hidden');
        this.gameScreen.classList.remove('hidden');

        this.showNextCard();
        this.startTimer();
    }

    startTimer() {
        this.stopTimer();
        this.deadline = performance.now() + this.timerSeconds * 1000;
        const tick = () => {
            const remaining = Math.max(0, this.deadline - performance.now());
            const fraction = remaining / (this.timerSeconds * 1000);
            if (this.timerBar) this.timerBar.style.width = `${fraction * 100}%`;
            if (this.timeLeftEl) this.timeLeftEl.textContent = Math.ceil(remaining / 1000);
            const low = remaining <= 5000;
            if (this.timerDisplay) this.timerDisplay.classList.toggle('low', low);
            if (this.timerBar) this.timerBar.classList.toggle('low', low);

            if (remaining <= 0) {
                this.endGame();
                return;
            }
            this.timerFrame = requestAnimationFrame(tick);
        };
        tick();
    }

    stopTimer() {
        if (this.timerFrame) cancelAnimationFrame(this.timerFrame);
        this.timerFrame = null;
    }

    showNextCard() {
        this.currentImage = this.nextImage();
        if (!this.currentImage || !this.imageContainer) return;

        this.currentCard = this.createImageCard(this.currentImage.path);
        this.imageContainer.innerHTML = '';
        this.imageContainer.appendChild(this.currentCard);
    }

    createImageCard(imagePath) {
        const card = document.createElement('div');
        card.className = 'swipe-card card-enter';

        const img = document.createElement('img');
        img.src = imagePath;
        img.alt = 'Image to classify';
        img.draggable = false;

        // Add loading state
        img.style.opacity = '0';
        img.style.transition = 'opacity 0.3s ease-in';

        img.onload = () => {
            img.style.opacity = '1';
        };

        img.onerror = () => {
            img.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100"%3E%3Crect width="100%25" height="100%25" fill="%23ddd"/%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" dy=".3em"%3EImage not found%3C/text%3E%3C/svg%3E';
            img.style.opacity = '1';
        };

        const stampReal = document.createElement('div');
        stampReal.className = 'swipe-stamp stamp-real';
        stampReal.textContent = 'REAL';
        const stampAi = document.createElement('div');
        stampAi.className = 'swipe-stamp stamp-ai';
        stampAi.textContent = 'AI';

        card.append(img, stampReal, stampAi);
        this.attachSwipe(card);
        return card;
    }

    attachSwipe(card) {
        let startX = 0;
        let startY = 0;
        let dx = 0;
        let dragging = false;

        card.addEventListener('pointerdown', (e) => {
            if (!this.isRunning || this.isAnimating) return;
            dragging = true;
            startX = e.clientX;
            startY = e.clientY;
            dx = 0;
            card.setPointerCapture(e.pointerId);
            card.classList.add('dragging');
            card.classList.remove('card-enter');
        });

        card.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            dx = e.clientX - startX;
            const dy = (e.clientY - startY) * 0.2;
            card.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 15}deg)`;
            this.setStamps(card, dx);
        });

        const endDrag = () => {
            if (!dragging) return;
            dragging = false;
            card.classList.remove('dragging');
            if (Math.abs(dx) >= SWIPE_THRESHOLD) {
                this.classifyImage(dx > 0 ? 'real' : 'ai');
            } else {
                // Not far enough — snap back
                card.style.transform = '';
                this.setStamps(card, 0);
            }
        };
        card.addEventListener('pointerup', endDrag);
        card.addEventListener('pointercancel', endDrag);
    }

    setStamps(card, dx) {
        const strength = Math.min(Math.abs(dx) / SWIPE_THRESHOLD, 1);
        card.querySelector('.stamp-real').style.opacity = dx > 0 ? strength : 0;
        card.querySelector('.stamp-ai').style.opacity = dx < 0 ? strength : 0;
    }

    classifyImage(classification) {
        if (!this.isRunning || this.isAnimating || !this.currentImage) return;
        this.isAnimating = true;

        // Determine correct label from the image folder (images/real or images/ai)
        let correctLabel;
        if (this.currentImage.path.startsWith('images/real/')) {
            correctLabel = 'real';
        } else if (this.currentImage.path.startsWith('images/ai/')) {
            correctLabel = 'ai';
        } else {
            correctLabel = this.currentImage.type; // fallback
        }
        const isCorrect = correctLabel === classification;

        this.answered++;
        if (isCorrect) this.score++;
        this.updateHud();

        this.flyOut(this.currentCard, classification === 'real' ? 1 : -1);
        this.showFeedback(isCorrect);

        setTimeout(() => {
            this.hideFeedback();
            this.isAnimating = false;
            if (this.isRunning) this.showNextCard();
        }, FEEDBACK_MS);
    }

    flyOut(card, direction) {
        if (!card) return;
        this.setStamps(card, direction * SWIPE_THRESHOLD);
        card.classList.remove('dragging', 'card-enter');
        card.classList.add('fly-out');
        card.style.transform = `translate(${direction * 150}%, -20px) rotate(${direction * 25}deg)`;
    }

    updateHud() {
        if (this.liveScore) this.liveScore.textContent = this.score;
        if (this.answeredCount) this.answeredCount.textContent = this.answered;
    }

    showFeedback(isCorrect) {
        this.feedbackIndicator.classList.remove('hidden', 'feedback-correct', 'feedback-wrong');
        this.feedbackIcon.className = isCorrect ? 'fas fa-check-circle' : 'fas fa-times-circle';
        this.feedbackText.textContent = isCorrect ? 'Correct!' : 'Wrong!';
        this.feedbackIndicator.classList.add(isCorrect ? 'feedback-correct' : 'feedback-wrong');
        this.feedbackIndicator.style.display = 'flex';
    }

    hideFeedback() {
        this.feedbackIndicator.style.display = 'none';
    }

    endGame() {
        this.isRunning = false;
        document.body.classList.remove('playing');
        this.stopTimer();

        if (this.gameScreen) this.gameScreen.classList.add('hidden');
        if (this.endScreen) this.endScreen.classList.remove('hidden');

        const percentage = this.answered > 0 ? Math.round((this.score / this.answered) * 100) : 0;

        if (this.finalScore) this.finalScore.textContent = `${this.score} of ${this.answered} correct`;
        if (this.scorePercentage) this.scorePercentage.textContent = `${percentage}%`;
        if (this.authentaScore) this.authentaScore.textContent = `${AUTHENTA_ACCURACY}%`;
        if (this.verdictText) {
            if (this.answered === 0) this.verdictText.textContent = "Time's up! No swipes this round";
            else if (percentage > AUTHENTA_ACCURACY) this.verdictText.textContent = 'You beat the AI!';
            else if (percentage === AUTHENTA_ACCURACY) this.verdictText.textContent = "It's a tie!";
            else this.verdictText.textContent = 'AI wins this round!';
        }

        this.moveToNextSet();
    }

    // Start the next round from the first set this round didn't reach
    moveToNextSet() {
        if (this.imageSets && this.imageSets.length > 0) {
            this.currentSetIndex = (this.lastShownSetIndex + 1) % this.imageSets.length;
        } else {
            this.currentSetIndex = 0;
        }
        localStorage.setItem('currentSetIndex', this.currentSetIndex.toString());
    }

    goToHome() {
        if (this.isRunning) {
            // Leaving mid-round abandons it without moving to the next set
            this.isRunning = false;
            this.stopTimer();
        }
        document.body.classList.remove('playing');
        this.hideFeedback();
        this.isAnimating = false;

        if (this.gameScreen) this.gameScreen.classList.add('hidden');
        if (this.endScreen) this.endScreen.classList.add('hidden');
        if (this.startScreen) this.startScreen.classList.remove('hidden');
    }

    async loadShowcaseImages() {
        try {
            const response = await fetch('content/showcase-images.json');
            if (!response.ok) throw new Error('Failed to load showcase images');


            const showcaseImages = await response.json();

            // Remove duplicates
            const uniqueImages = Array.from(new Set(showcaseImages));

            const width = window.innerWidth;
            let numberOfImages = 70;
            if (width < 1024) numberOfImages = 50;
            if (width < 768) numberOfImages = 30;
            const selectedImages = uniqueImages.slice(0, numberOfImages);

            const showcaseGrid = document.getElementById('showcaseGrid');
            if (!showcaseGrid) return;
            showcaseGrid.innerHTML = '';
            const sizeClasses = ['size-small', 'size-large', 'size-xlarge'];
            selectedImages.forEach(imagePath => {
                const img = document.createElement('img');
                img.src = `${imagePath}`;
                img.alt = 'Sample image';
                // Randomly assign a size class
                const randomSize = sizeClasses[Math.floor(Math.random() * sizeClasses.length)];
                img.className = `showcase-image ${randomSize}`;
                img.loading = 'lazy';
                showcaseGrid.appendChild(img);
            });

        } catch (err) {
            console.error('Error loading showcase images:', err);
        }
    }
}


let game;
document.addEventListener('DOMContentLoaded', () => {
    game = new AuthentaGame();
});
