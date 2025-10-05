// Ingestion Module: Speech-to-Text recording and Document/Image OCR
window.ingestionModule = {
    isInitialized: false,
    recognition: null,
    recordedTextBuffer: '',
    selectedFile: null,

    init() {
        try {
            this.setupSTT();
            this.setupOCR();
            this.isInitialized = true;
            console.log('🧩 Ingestion module initialized');
        } catch (err) {
            console.error('Ingestion init error:', err);
        }
    },

    // ===== Speech-to-Text =====
    setupSTT() {
        const startBtn = document.getElementById('recordStartBtn');
        const stopBtn = document.getElementById('recordStopBtn');
        const langSelect = document.getElementById('sttLang');

        if (!startBtn || !stopBtn || !langSelect) return;

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            this.updateSTTStatus('❌ Speech recognition not supported');
            return;
        }

        this.recognition = new SpeechRecognition();
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = langSelect.value;

        langSelect.addEventListener('change', () => {
            this.recognition.lang = langSelect.value;
        });

        this.recognition.onstart = () => {
            this.recordedTextBuffer = '';
            startBtn.disabled = true;
            stopBtn.disabled = false;
            this.updateSTTStatus('🎙️ Listening...');
            app.showNotification('Recording started', 'info');
        };

        this.recognition.onresult = (event) => {
            let interim = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    this.recordedTextBuffer += transcript + ' ';
                } else {
                    interim += transcript;
                }
            }
            this.updateSTTBadge();
        };

        this.recognition.onerror = (e) => {
            console.warn('STT error:', e);
            app.showNotification('Speech recognition error', 'warning');
            this.updateSTTStatus('⚠️ Error');
        };

        this.recognition.onend = () => {
            startBtn.disabled = false;
            stopBtn.disabled = true;
            this.updateSTTStatus('✅ Recording stopped');
            if (this.recordedTextBuffer.trim().length > 0) {
                this.appendToEditor(this.recordedTextBuffer.trim());
                app.showNotification('Transcribed text added to editor', 'success');
            }
        };

        startBtn.addEventListener('click', () => {
            try { this.recognition.start(); } catch (_) {}
        });
        stopBtn.addEventListener('click', () => {
            try { this.recognition.stop(); } catch (_) {}
        });
    },

    updateSTTBadge() {
        const badge = document.getElementById('sttBadge');
        if (badge) {
            badge.textContent = 'Transcribing';
        }
    },

    updateSTTStatus(text) {
        const el = document.getElementById('sttStatus');
        if (el) el.textContent = text;
    },

    appendToEditor(text) {
        const ta = document.getElementById('inputText');
        if (!ta) return;
        const existing = ta.value.trim();
        const combined = existing ? `${existing}\n\n${text}` : text;
        ta.value = combined;
        if (window.app) {
            window.app.updateTextStats();
            window.app.showNotification('Text appended to editor', 'success');
        }
    },

    // ===== OCR =====
    setupOCR() {
        const fileInput = document.getElementById('fileInput');
        const chooseBtn = document.getElementById('chooseFileBtn');
        const processBtn = document.getElementById('processFileBtn');
        const dropZone = document.getElementById('dropZone');

        if (!fileInput || !chooseBtn || !processBtn || !dropZone) return;

        chooseBtn.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => this.onFileSelected(e.target.files?.[0] || null));

        dropZone.addEventListener('click', () => fileInput.click());
        dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('has-content'); });
        dropZone.addEventListener('dragleave', () => dropZone.classList.remove('has-content'));
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('has-content');
            const file = e.dataTransfer.files?.[0];
            this.onFileSelected(file || null);
        });

        processBtn.addEventListener('click', () => this.processSelectedFile());
    },

    onFileSelected(file) {
        const processBtn = document.getElementById('processFileBtn');
        const status = document.getElementById('ocrStatus');
        if (!file) return;
        this.selectedFile = file;
        if (processBtn) processBtn.disabled = false;
        if (status) status.textContent = `📄 Selected: ${file.name}`;
    },

    async processSelectedFile() {
        if (!this.selectedFile) return;
        const status = document.getElementById('ocrStatus');
        try {
            if (status) status.textContent = '⚙️ Extracting...';
            app.showProgress(true, 'Extracting text...');
            app.updateProgress(10);

            const file = this.selectedFile;
            const ext = (file.name.split('.').pop() || '').toLowerCase();
            let extracted = '';

            if (['jpg','jpeg','png','gif','bmp','webp'].includes(ext)) {
                extracted = await this.extractFromImage(file);
            } else if (ext === 'pdf') {
                extracted = await this.extractFromPDF(file);
            } else if (ext === 'docx') {
                extracted = await this.extractFromDOCX(file);
            } else {
                throw new Error('Unsupported file type');
            }

            app.updateProgress(90);
            if (extracted && extracted.trim().length > 0) {
                this.appendToEditor(extracted.trim());
                app.showNotification('Extracted text added to editor', 'success');
                if (status) status.textContent = '✅ Extraction complete';
            } else {
                if (status) status.textContent = '⚠️ No text found';
                app.showNotification('No text found in file', 'warning');
            }
        } catch (err) {
            console.error('OCR error:', err);
            if (status) status.textContent = '❌ Extraction failed';
            app.showNotification('Extraction failed', 'error');
        } finally {
            setTimeout(() => app.showProgress(false), 500);
        }
    },

    async extractFromImage(file) {
        if (!window.Tesseract) throw new Error('Tesseract not loaded');
        const { Tesseract } = window;
        const result = await Tesseract.recognize(file, 'eng', {
            logger: (m) => {
                if (m.status === 'recognizing text' && m.progress) {
                    app.updateProgress(Math.round(m.progress * 80) + 10);
                }
            }
        });
        return result?.data?.text || '';
    },

    async extractFromPDF(file) {
        if (!window['pdfjsLib']) throw new Error('pdfjs not loaded');
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let text = '';
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            const strings = content.items.map((item) => item.str);
            text += strings.join(' ') + '\n';
            app.updateProgress(Math.min(80, Math.round((i / pdf.numPages) * 80) + 10));
        }
        return text;
    },

    async extractFromDOCX(file) {
        if (!window.mammoth) throw new Error('Mammoth not loaded');
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        return result?.value || '';
    }
};

// Auto-init ingestion when DOM ready
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(() => {
        if (window.ingestionModule && !window.ingestionModule.isInitialized) {
            window.ingestionModule.init();
        }
    }, 100);
});


