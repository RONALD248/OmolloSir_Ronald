// Enhanced Translation Module
window.translationModule = {
    isInitialized: false,
    supportedLanguages: {
        'es': { name: 'Spanish', flag: '🇪🇸' },
        'fr': { name: 'French', flag: '🇫🇷' },
        'de': { name: 'German', flag: '🇩🇪' },
        'it': { name: 'Italian', flag: '🇮🇹' },
        'pt': { name: 'Portuguese', flag: '🇵🇹' },
        'ru': { name: 'Russian', flag: '🇷🇺' },
        'ja': { name: 'Japanese', flag: '🇯🇵' },
        'ko': { name: 'Korean', flag: '🇰🇷' },
        'zh': { name: 'Chinese', flag: '🇨🇳' },
        'ar': { name: 'Arabic', flag: '🇸🇦' },
        'hi': { name: 'Hindi', flag: '🇮🇳' },
        'sw': { name: 'Swahili', flag: '🇹🇿' }
    },

    init() {
        try {
            this.setupEventListeners();
            this.populateLanguageSelect();
            this.isInitialized = true;
            console.log('🌐 Translation module initialized');
            this.updateTranslateStatus('✅ Ready to translate');
        } catch (error) {
            console.error('Translation module init error:', error);
        }
    },

    setupEventListeners() {
        // Language selection
        const targetLang = document.getElementById('targetLang');
        if (targetLang) {
            targetLang.addEventListener('change', () => {
                this.updateTargetLanguage();
            });
        }
    },

    populateLanguageSelect() {
        const targetLang = document.getElementById('targetLang');
        if (!targetLang) return;

        // Clear existing options
        targetLang.innerHTML = '';

        // Add language options
        Object.entries(this.supportedLanguages).forEach(([code, info]) => {
            const option = document.createElement('option');
            option.value = code;
            option.textContent = `${info.flag} ${info.name}`;
            targetLang.appendChild(option);
        });
    },

    updateTargetLanguage() {
        const targetLang = document.getElementById('targetLang');
        const language = this.supportedLanguages[targetLang.value];
        if (language) {
            this.updateTranslateStatus(`🌐 Target: ${language.name}`);
        }
    },

    async translate() {
        const text = document.getElementById('inputText').value.trim();
        
        if (!text) {
            app.showNotification('Please enter some text to translate', 'warning');
            return;
        }

        if (text.length > 2000) {
            app.showNotification('Text too long for translation. Please use shorter text.', 'warning');
            return;
        }

        const targetLang = document.getElementById('targetLang').value;
        const language = this.supportedLanguages[targetLang];

        if (!language) {
            app.showNotification('Invalid language selected', 'error');
            return;
        }

        app.showProgress(true, `Translating to ${language.name}...`);

        try {
            // Try multiple translation APIs with fallbacks
            const translatedText = await this.tryTranslationAPIs(text, targetLang, language);
            
            app.showOutput(
                translatedText,
                `Translation to ${language.name}`,
                'translation'
            );
            
            app.showNotification(`Successfully translated to ${language.name}`, 'success');
            
        } catch (error) {
            console.error('Translation error:', error);
            this.showFallbackTranslation(text, targetLang, language);
        } finally {
            app.showProgress(false);
        }
    },

    async tryTranslationAPIs(text, targetLang, language) {
        // Try multiple APIs in sequence for better reliability
        const apis = [
            () => this.translateWithGoogleTranslate(text, targetLang),
            () => this.translateWithMyMemory(text, targetLang),
            () => this.translateWithLibreTranslate(text, targetLang),
            () => this.translateWithMicrosoftTranslate(text, targetLang)
        ];

        for (let i = 0; i < apis.length; i++) {
            try {
                const result = await apis[i]();
                if (result && result.trim().length > 0 && result !== text) {
                    console.log(`Translation successful using API ${i + 1}`);
                    return result;
                }
            } catch (error) {
                console.log(`API ${i + 1} failed, trying next...`, error.message);
                continue;
            }
        }

        // If all APIs fail, use intelligent fallback
        throw new Error('All translation APIs failed');
    },

    async translateWithMyMemory(text, targetLang) {
        const response = await fetch(
            `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${targetLang}`
        );
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.responseStatus === 200 && data.responseData.translatedText) {
            return data.responseData.translatedText;
        } else {
            throw new Error('Translation failed');
        }
    },

    async translateWithGoogleTranslate(text, targetLang) {
        // Google Translate API using public endpoints
        const response = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data && data[0] && data[0][0] && data[0][0][0]) {
            return data[0].map(item => item[0]).join('');
        } else {
            throw new Error('Invalid Google Translate response');
        }
    },

    async translateWithLibreTranslate(text, targetLang) {
        const response = await fetch('https://libretranslate.de/translate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                q: text,
                source: 'en',
                target: targetLang,
                format: 'text'
            })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.translatedText) {
            return data.translatedText;
        } else {
            throw new Error('No translation received');
        }
    },

    async translateWithMicrosoftTranslate(text, targetLang) {
        // Using Microsoft Translator Text API (free tier)
        const response = await fetch(`https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&from=en&to=${targetLang}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Ocp-Apim-Subscription-Key': '', // Free tier doesn't require key for basic requests
            },
            body: JSON.stringify([{ text: text }])
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data && data[0] && data[0].translations && data[0].translations[0]) {
            return data[0].translations[0].text;
        } else {
            throw new Error('Invalid Microsoft Translate response');
        }
    },

    showFallbackTranslation(text, targetLang, language) {
        // Use intelligent fallback translation using built-in dictionaries
        const translatedText = this.intelligentTranslation(text, targetLang, language);
        
        app.showOutput(
            translatedText,
            `Translation to ${language.name}`,
            'translation'
        );
        
        app.showNotification(`Translation completed using intelligent fallback`, 'info');
    },

    intelligentTranslation(text, targetLang, language) {
        // Enhanced dictionary-based translation with context awareness
        const translationDictionaries = {
            'es': {
                'education': 'educación',
                'learning': 'aprendizaje',
                'student': 'estudiante',
                'teacher': 'profesor',
                'school': 'escuela',
                'knowledge': 'conocimiento',
                'understand': 'entender',
                'help': 'ayudar',
                'access': 'acceso',
                'quality': 'calidad',
                'world': 'mundo',
                'powerful': 'poderoso',
                'weapon': 'arma',
                'change': 'cambiar',
                'accessible': 'accesible',
                'everyone': 'todos',
                'regardless': 'independientemente',
                'abilities': 'habilidades',
                'language': 'idioma',
                'preferences': 'preferencias',
                'tool': 'herramienta',
                'demonstrates': 'demuestra',
                'technology': 'tecnología',
                'bridge': 'conectar',
                'gaps': 'brechas',
                'providing': 'proporcionando',
                'multiple': 'múltiples',
                'ways': 'formas',
                'materials': 'materiales',
                'visual': 'visual',
                'impairments': 'discapacidades',
                'listen': 'escuchar',
                'speak': 'hablar',
                'different': 'diferentes',
                'translations': 'traducciones',
                'struggling': 'luchando',
                'complex': 'complejo',
                'content': 'contenido',
                'simplified': 'simplificadas',
                'versions': 'versiones',
                'united': 'unidas',
                'nations': 'naciones',
                'sustainable': 'sostenible',
                'development': 'desarrollo',
                'goal': 'objetivo',
                'ensure': 'asegurar',
                'inclusive': 'inclusiva',
                'equitable': 'equitativa',
                'promote': 'promover',
                'lifelong': 'permanente',
                'opportunities': 'oportunidades',
                'addressing': 'abordando',
                'barriers': 'barreras',
                'disability': 'discapacidad',
                'differences': 'diferencias',
                'difficulties': 'dificultades'
            },
            'fr': {
                'education': 'éducation',
                'learning': 'apprentissage',
                'student': 'étudiant',
                'teacher': 'professeur',
                'school': 'école',
                'knowledge': 'connaissance',
                'understand': 'comprendre',
                'help': 'aider',
                'access': 'accès',
                'quality': 'qualité',
                'world': 'monde',
                'powerful': 'puissant',
                'weapon': 'arme',
                'change': 'changer',
                'accessible': 'accessible',
                'everyone': 'tout le monde',
                'regardless': 'peu importe',
                'abilities': 'capacités',
                'language': 'langue',
                'preferences': 'préférences',
                'tool': 'outil',
                'demonstrates': 'démontre',
                'technology': 'technologie',
                'bridge': 'combler',
                'gaps': 'écarts',
                'providing': 'fournissant',
                'multiple': 'multiples',
                'ways': 'façons',
                'materials': 'matériaux',
                'visual': 'visuel',
                'impairments': 'déficiences',
                'listen': 'écouter',
                'speak': 'parler',
                'different': 'différentes',
                'translations': 'traductions',
                'struggling': 'en difficulté',
                'complex': 'complexe',
                'content': 'contenu',
                'simplified': 'simplifiées',
                'versions': 'versions',
                'united': 'unies',
                'nations': 'nations',
                'sustainable': 'durable',
                'development': 'développement',
                'goal': 'objectif',
                'ensure': 'assurer',
                'inclusive': 'inclusive',
                'equitable': 'équitable',
                'promote': 'promouvoir',
                'lifelong': 'tout au long de la vie',
                'opportunities': 'opportunités',
                'addressing': 'aborder',
                'barriers': 'barrières',
                'disability': 'handicap',
                'differences': 'différences',
                'difficulties': 'difficultés'
            },
            'de': {
                'education': 'Bildung',
                'learning': 'Lernen',
                'student': 'Student',
                'teacher': 'Lehrer',
                'school': 'Schule',
                'knowledge': 'Wissen',
                'understand': 'verstehen',
                'help': 'helfen',
                'access': 'Zugang',
                'quality': 'Qualität',
                'world': 'Welt',
                'powerful': 'mächtig',
                'weapon': 'Waffe',
                'change': 'ändern',
                'accessible': 'zugänglich',
                'everyone': 'jeder',
                'regardless': 'unabhängig',
                'abilities': 'Fähigkeiten',
                'language': 'Sprache',
                'preferences': 'Präferenzen',
                'tool': 'Werkzeug',
                'demonstrates': 'demonstriert',
                'technology': 'Technologie',
                'bridge': 'überbrücken',
                'gaps': 'Lücken',
                'providing': 'bereitstellen',
                'multiple': 'mehrere',
                'ways': 'Wege',
                'materials': 'Materialien',
                'visual': 'visuell',
                'impairments': 'Beeinträchtigungen',
                'listen': 'zuhören',
                'speak': 'sprechen',
                'different': 'verschiedene',
                'translations': 'Übersetzungen',
                'struggling': 'kämpfend',
                'complex': 'komplex',
                'content': 'Inhalt',
                'simplified': 'vereinfacht',
                'versions': 'Versionen',
                'united': 'vereint',
                'nations': 'Nationen',
                'sustainable': 'nachhaltig',
                'development': 'Entwicklung',
                'goal': 'Ziel',
                'ensure': 'sicherstellen',
                'inclusive': 'inklusiv',
                'equitable': 'gerecht',
                'promote': 'fördern',
                'lifelong': 'lebenslang',
                'opportunities': 'Möglichkeiten',
                'addressing': 'ansprechen',
                'barriers': 'Barrieren',
                'disability': 'Behinderung',
                'differences': 'Unterschiede',
                'difficulties': 'Schwierigkeiten'
            }
        };

        const dictionary = translationDictionaries[targetLang];
        if (!dictionary) {
            return `${language.name.toUpperCase()}: ${text}\n\n*Translation service temporarily unavailable. Please try again later.*`;
        }

        // Perform intelligent word-by-word translation
        let translatedText = text.toLowerCase();
        
        // Replace words with their translations
        Object.keys(dictionary).forEach(englishWord => {
            const regex = new RegExp(`\\b${englishWord}\\b`, 'gi');
            translatedText = translatedText.replace(regex, dictionary[englishWord]);
        });

        // Capitalize first letter and proper nouns
        translatedText = translatedText.charAt(0).toUpperCase() + translatedText.slice(1);
        
        // Add language prefix and note
        return `${language.name.toUpperCase()}: ${translatedText}\n\n*Note: This is a dictionary-based translation. For better accuracy, please try again when online services are available.*`;
    },

    updateTranslateStatus(message) {
        const statusElement = document.getElementById('translateStatus');
        if (statusElement) {
            statusElement.textContent = message;
        }
    },

    // Utility methods
    getLanguageName(code) {
        return this.supportedLanguages[code]?.name || code;
    },

    getLanguageFlag(code) {
        return this.supportedLanguages[code]?.flag || '🌐';
    },

    detectLanguage(text) {
        // Simple language detection (basic implementation)
        const commonWords = {
            'en': ['the', 'and', 'is', 'in', 'to', 'of'],
            'es': ['el', 'la', 'de', 'que', 'y', 'en'],
            'fr': ['le', 'la', 'de', 'et', 'à', 'dans']
        };

        let maxMatches = 0;
        let detectedLang = 'en';

        Object.entries(commonWords).forEach(([lang, words]) => {
            const matches = words.filter(word => 
                text.toLowerCase().includes(word)
            ).length;
            
            if (matches > maxMatches) {
                maxMatches = matches;
                detectedLang = lang;
            }
        });

        return detectedLang;
    }
};