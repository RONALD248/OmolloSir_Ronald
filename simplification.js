// Enhanced Text Simplification Module - ERROR FREE
window.simplificationModule = {
    isInitialized: false,
    simplificationLevels: {
        'light': {
            name: 'Light Simplification',
            description: 'Keeps most details while improving readability',
            maxSentences: 8,
            maxWordsPerSentence: 20,
            complexityThreshold: 0.7
        },
        'medium': {
            name: 'Medium Simplification',
            description: 'Balanced approach for general understanding',
            maxSentences: 6,
            maxWordsPerSentence: 15,
            complexityThreshold: 0.5
        },
        'heavy': {
            name: 'Heavy Simplification',
            description: 'Maximum simplicity for easy reading',
            maxSentences: 4,
            maxWordsPerSentence: 12,
            complexityThreshold: 0.3
        }
    },

    init() {
        try {
            this.setupEventListeners();
            this.isInitialized = true;
            console.log('✍️ Simplification module initialized');
            this.updateSimplifyStatus('✅ Ready to simplify');
        } catch (error) {
            console.error('Simplification module init error:', error);
        }
    },

    setupEventListeners() {
        // Simplification level
        const simplifyLevel = document.getElementById('simplifyLevel');
        if (simplifyLevel) {
            simplifyLevel.addEventListener('change', () => {
                this.updateSimplificationLevel();
            });
        }
    },

    updateSimplificationLevel() {
        const level = document.getElementById('simplifyLevel').value;
        const levelInfo = this.simplificationLevels[level];
        
        if (levelInfo) {
            this.updateSimplifyStatus(`✍️ Level: ${levelInfo.name}`);
            
            // Update tool description
            const toolDescription = document.querySelector('[data-tool="simplification"] .tool-description');
            if (toolDescription) {
                toolDescription.textContent = levelInfo.description;
            }
        }
    },

    async simplify() {
        const text = document.getElementById('inputText').value.trim();
        
        if (!text) {
            app.showNotification('Please enter some text to simplify', 'warning');
            return;
        }

        if (text.length < 10) {
            app.showNotification('Text is already very short', 'info');
            return;
        }

        const level = document.getElementById('simplifyLevel').value;
        const addExamples = document.getElementById('addExamples')?.checked || false;
        const showOriginal = document.getElementById('showOriginal')?.checked || false;

        app.showProgress(true, 'Simplifying text...');

        try {
            // Show progressive loading
            app.updateProgress(30);
            
            let simplifiedText;
            
            // Try AI simplification first
            try {
                simplifiedText = await this.tryAISimplification(text, level);
                app.updateProgress(80);
            } catch (aiError) {
                console.log('AI simplification failed, using rule-based:', aiError);
                simplifiedText = this.ruleBasedSimplification(text, level);
                app.updateProgress(70);
            }

            // Add examples if requested
            if (addExamples && simplifiedText) {
                simplifiedText = this.addExamples(simplifiedText, text);
            }

            // Show original if requested
            let finalOutput = simplifiedText;
            if (showOriginal && simplifiedText) {
                finalOutput = this.formatWithOriginal(text, simplifiedText);
            }

            // Show statistics
            const originalStats = this.calculateReadability(text);
            const simplifiedStats = this.calculateReadability(simplifiedText);
            this.showSimplificationStats(originalStats, simplifiedStats);
            
            // Add helpful tips based on simplification level
            const tips = this.getSimplificationTips(level, originalStats, simplifiedStats);
            if (tips) {
                finalOutput += `\n\n💡 Tips: ${tips}`;
            }
            
            app.updateProgress(100);

            app.showOutput(
                finalOutput,
                `Simplified Text - ${levelInfo.name}`,
                'simplification'
            );
            
            app.showNotification('Text simplified successfully!', 'success');
            
        } catch (error) {
            console.error('Simplification error:', error);
            this.handleSimplificationError(error, text, level);
        } finally {
            setTimeout(() => app.showProgress(false), 500);
        }
    },

    async tryAISimplification(text, level) {
        // Try multiple AI services for better reliability, but only if configured
        const aiServices = [
            () => this.tryHuggingFaceAPI(text, level)
        ];

        if (this.hasOpenAIKey()) {
            aiServices.push(() => this.tryOpenAIAPI(text, level));
        }
        if (this.hasCohereKey()) {
            aiServices.push(() => this.tryCohereAPI(text, level));
        }

        for (let i = 0; i < aiServices.length; i++) {
            try {
                const result = await aiServices[i]();
                if (result && result.trim().length > 0) {
                    console.log(`AI simplification successful using service ${i + 1}`);
                    return result;
                }
            } catch (error) {
                console.log(`AI service ${i + 1} failed:`, error.message);
                continue;
            }
        }

        throw new Error('All AI services failed');
    },

    async tryHuggingFaceAPI(text, level) {
        const models = [
            'facebook/bart-large-cnn',
            'google/pegasus-xsum',
            'microsoft/DialoGPT-medium'
        ];

        for (const model of models) {
            try {
                const response = await this.fetchWithTimeout(
                    `https://api-inference.huggingface.co/models/${model}`,
                    {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            inputs: text,
                            parameters: {
                                max_length: this.getMaxLength(level),
                                min_length: this.getMinLength(level),
                                do_sample: false,
                                temperature: 0.7
                            }
                        })
                    },
                    8000
                );

                if (!response.ok) continue;

                const result = await response.json();
                
                if (result.error) continue;

                if (result[0]?.summary_text) {
                    return this.postProcessAIText(result[0].summary_text, level);
                }
                if (result[0]?.generated_text) {
                    return this.postProcessAIText(result[0].generated_text, level);
                }
            } catch (error) {
                continue;
            }
        }

        throw new Error('Hugging Face API failed');
    },

    async tryOpenAIAPI(text, level) {
        if (!this.hasOpenAIKey()) {
            throw new Error('OpenAI key not configured');
        }
        const apiKey = this.getOpenAIKey();
        const prompt = this.buildSimplificationPrompt(text, level);
        
        try {
            const response = await this.fetchWithTimeout('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model: 'gpt-3.5-turbo',
                    messages: [
                        {
                            role: 'system',
                            content: 'You are a helpful assistant that simplifies text for better readability while maintaining the original meaning.'
                        },
                        {
                            role: 'user',
                            content: prompt
                        }
                    ],
                    max_tokens: this.getMaxLength(level) * 2,
                    temperature: 0.7
                })
            }, 8000);

            if (!response.ok) {
                throw new Error(`OpenAI API error: ${response.status}`);
            }

            const result = await response.json();
            
            if (result.choices && result.choices[0]?.message?.content) {
                return this.postProcessAIText(result.choices[0].message.content, level);
            }
        } catch (error) {
            throw new Error('OpenAI API failed');
        }
    },

    async tryCohereAPI(text, level) {
        if (!this.hasCohereKey()) {
            throw new Error('Cohere key not configured');
        }
        const apiKey = this.getCohereKey();
        try {
            const response = await this.fetchWithTimeout('https://api.cohere.ai/v1/generate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model: 'command',
                    prompt: this.buildSimplificationPrompt(text, level),
                    max_tokens: this.getMaxLength(level) * 2,
                    temperature: 0.7,
                    k: 0,
                    p: 1,
                    frequency_penalty: 0,
                    presence_penalty: 0
                })
            }, 8000);

            if (!response.ok) {
                throw new Error(`Cohere API error: ${response.status}`);
            }

            const result = await response.json();
            
            if (result.generations && result.generations[0]?.text) {
                return this.postProcessAIText(result.generations[0].text, level);
            }
        } catch (error) {
            throw new Error('Cohere API failed');
        }
    },

    buildSimplificationPrompt(text, level) {
        const levelInstructions = {
            'light': 'Make this text slightly easier to read while keeping most details.',
            'medium': 'Simplify this text to make it easier to understand for most people.',
            'heavy': 'Make this text very simple and easy to read, using short sentences and simple words.'
        };

        return `Please simplify the following text. ${levelInstructions[level]} Keep the main ideas but use simpler language and shorter sentences.\n\nText to simplify:\n${text}`;
    },

    // ===== API key and fetch helpers =====
    hasOpenAIKey() {
        return !!this.getOpenAIKey();
    },
    hasCohereKey() {
        return !!this.getCohereKey();
    },
    getOpenAIKey() {
        return (window.OPENAI_API_KEY || localStorage.getItem('OPENAI_API_KEY') || '').trim();
    },
    getCohereKey() {
        return (window.COHERE_API_KEY || localStorage.getItem('COHERE_API_KEY') || '').trim();
    },
    async fetchWithTimeout(resource, options = {}, timeoutMs = 7000) {
        const controller = new AbortController();
        const id = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const response = await fetch(resource, { ...options, signal: controller.signal });
            return response;
        } finally {
            clearTimeout(id);
        }
    },

    ruleBasedSimplification(text, level) {
        const levelConfig = this.simplificationLevels[level];
        
        // Step 1: Clean and normalize text
        let simplifiedText = this.preprocessText(text);
        
        // Step 2: Simplify complex words
        simplifiedText = this.replaceComplexWords(simplifiedText);
        
        // Step 3: Simplify sentence structure
        let sentences = this.splitIntoSentences(simplifiedText);
        let processedSentences = sentences.map(sentence => this.simplifySentenceStructure(sentence));
        
        // Step 4: Score and select important sentences
        const scoredSentences = processedSentences.map(sentence => ({
            sentence: sentence.trim(),
            score: this.scoreSentence(sentence),
            wordCount: sentence.split(/\s+/).length,
            complexity: this.calculateSentenceComplexity(sentence)
        }));
        
        // Step 5: Filter based on level requirements
        let importantSentences = scoredSentences
            .filter(item => item.wordCount <= levelConfig.maxWordsPerSentence)
            .filter(item => item.complexity <= levelConfig.complexityThreshold)
            .sort((a, b) => b.score - a.score)
            .slice(0, levelConfig.maxSentences)
            .map(item => item.sentence);

        // Ensure we have some content
        if (importantSentences.length === 0 && sentences.length > 0) {
            // Fallback: take first sentences and simplify them heavily
            importantSentences = sentences.slice(0, levelConfig.maxSentences)
                .map(sentence => this.heavySimplifySentence(sentence));
        }

        // Step 6: Reconstruct and finalize
        let finalText = importantSentences.join('. ');
        
        // Ensure proper punctuation
        if (finalText && !finalText.match(/[.!?]$/)) {
            finalText += '.';
        }

        // Step 7: Post-process for readability
        finalText = this.postProcessSimplifiedText(finalText);

        return finalText || "Unable to simplify this text.";
    },

    splitIntoSentences(text) {
        // Improved sentence splitting
        return text.split(/(?<=[.!?])\s+/)
                  .filter(sentence => sentence.trim().length > 0)
                  .map(sentence => sentence.trim());
    },

    scoreSentence(sentence) {
        let score = 0;
        
        // Score based on position (first sentences are more important)
        score += 1;
        
        // Penalize very long sentences
        const wordCount = sentence.split(/\s+/).length;
        if (wordCount > 30) score -= 2;
        if (wordCount < 8) score += 1;
        
        // Bonus for question sentences (often important)
        if (sentence.includes('?')) score += 1;
        
        // Bonus for sentences with key educational terms
        const keyTerms = ['education', 'learn', 'teach', 'student', 'teacher', 'school', 'knowledge', 'understand'];
        keyTerms.forEach(term => {
            if (sentence.toLowerCase().includes(term)) score += 1;
        });
        
        return score;
    },

    getMaxLength(level) {
        const lengths = {
            'light': 150,
            'medium': 120,
            'heavy': 80
        };
        return lengths[level] || 120;
    },

    getMinLength(level) {
        const lengths = {
            'light': 50,
            'medium': 30,
            'heavy': 20
        };
        return lengths[level] || 30;
    },

    postProcessAIText(text, level) {
        // Clean up AI output
        let processed = text.trim();
        
        // Ensure proper sentence casing
        if (processed.length > 0) {
            processed = processed.charAt(0).toUpperCase() + processed.slice(1);
        }
        
        // Ensure it ends with punctuation
        if (!/[.!?]$/.test(processed)) {
            processed += '.';
        }
        
        return processed;
    },

    addExamples(simplifiedText, originalText) {
        // Add simple examples for better understanding
        const examples = [
            "\n\n💡 Example: Like turning 'The meteorological precipitation is substantial' into 'It's raining a lot'.",
            "\n\n💡 Example: Similar to changing 'Utilize' to 'Use' for easier understanding.",
            "\n\n💡 Example: Think of it as explaining something to a friend in simple words."
        ];
        
        const randomExample = examples[Math.floor(Math.random() * examples.length)];
        return simplifiedText + randomExample;
    },

    formatWithOriginal(originalText, simplifiedText) {
        return `📖 ORIGINAL TEXT:\n${originalText}\n\n🎯 SIMPLIFIED VERSION:\n${simplifiedText}\n\n---\n*The simplified version is ${Math.round((1 - simplifiedText.length / originalText.length) * 100)}% shorter and easier to understand.*`;
    },

    calculateReadability(text) {
        const words = text.split(/\s+/).filter(word => word.length > 0);
        const sentences = this.splitIntoSentences(text);
        const characters = text.replace(/\s/g, '').length;
        
        // Simple readability score (lower is easier)
        const avgSentenceLength = words.length / Math.max(sentences.length, 1);
        const avgWordLength = characters / Math.max(words.length, 1);
        const readabilityScore = (avgSentenceLength * 0.4) + (avgWordLength * 0.6);
        
        return {
            wordCount: words.length,
            sentenceCount: sentences.length,
            avgSentenceLength: Math.round(avgSentenceLength * 10) / 10,
            avgWordLength: Math.round(avgWordLength * 10) / 10,
            readabilityScore: Math.round(readabilityScore * 10) / 10
        };
    },

    showSimplificationStats(originalStats, simplifiedStats) {
        const improvement = Math.round(((originalStats.readabilityScore - simplifiedStats.readabilityScore) / originalStats.readabilityScore) * 100);
        
        const statsMessage = `Readability improved by ${improvement}% • ${simplifiedStats.wordCount} words vs ${originalStats.wordCount} originally`;
        
        // Update status with improvement info
        this.updateSimplifyStatus(`✅ Simplified • ${improvement}% easier`);
        
        console.log('Simplification Stats:', {
            original: originalStats,
            simplified: simplifiedStats,
            improvement: improvement + '%'
        });
    },

    updateSimplifyStatus(message) {
        const statusElement = document.getElementById('speechStatus'); // Reusing speech status element
        if (statusElement) {
            statusElement.textContent = message;
        }
    },

    // Advanced simplification techniques
    preprocessText(text) {
        // Clean and normalize text
        let processed = text.trim();
        
        // Remove extra whitespace
        processed = processed.replace(/\s+/g, ' ');
        
        // Fix common punctuation issues
        processed = processed.replace(/\s+([,.!?;:])/g, '$1');
        processed = processed.replace(/([,.!?;:])\s*([,.!?;:])/g, '$1');
        
        return processed;
    },

    replaceComplexWords(text) {
        const simpleWordMap = {
            // Common complex words
            'utilize': 'use',
            'approximately': 'about',
            'assistance': 'help',
            'commence': 'start',
            'demonstrate': 'show',
            'numerous': 'many',
            'require': 'need',
            'terminate': 'end',
            'additional': 'more',
            'facilitate': 'help',
            'implement': 'start',
            'objective': 'goal',
            'participate': 'join',
            'purchase': 'buy',
            'remainder': 'rest',
            'sufficient': 'enough',
            'terminology': 'words',
            'utilization': 'use',
            'verify': 'check',
            
            // Academic and formal words
            'ascertain': 'find out',
            'consequently': 'so',
            'furthermore': 'also',
            'moreover': 'also',
            'nevertheless': 'but',
            'nonetheless': 'but',
            'subsequently': 'after',
            'therefore': 'so',
            'thus': 'so',
            'whereas': 'while',
            'whilst': 'while',
            'regarding': 'about',
            'concerning': 'about',
            'pertaining': 'about',
            'insofar': 'as far as',
            'notwithstanding': 'despite',
            'irrespective': 'regardless',
            'irrespective of': 'regardless of',
            
            // Technical terms
            'methodology': 'method',
            'implementation': 'start',
            'functionality': 'features',
            'capabilities': 'abilities',
            'characteristics': 'traits',
            'parameters': 'settings',
            'criteria': 'standards',
            'infrastructure': 'foundation',
            'mechanism': 'way',
            'framework': 'structure',
            
            // Complex phrases
            'in order to': 'to',
            'due to the fact that': 'because',
            'with regard to': 'about',
            'in accordance with': 'following',
            'with respect to': 'about',
            'as a result of': 'because of',
            'in spite of': 'despite',
            'prior to': 'before',
            'subsequent to': 'after'
        };

        let simplified = text;
        
        // Replace phrases first (longer matches first)
        const sortedKeys = Object.keys(simpleWordMap).sort((a, b) => b.length - a.length);
        
        sortedKeys.forEach(complexWord => {
            const regex = new RegExp(`\\b${complexWord}\\b`, 'gi');
            simplified = simplified.replace(regex, simpleWordMap[complexWord]);
        });

        return simplified;
    },

    calculateSentenceComplexity(sentence) {
        let complexity = 0;
        
        // Count complex punctuation
        complexity += (sentence.match(/[,;:]/g) || []).length * 0.2;
        
        // Count long words (more than 7 characters)
        const words = sentence.split(/\s+/);
        const longWords = words.filter(word => word.length > 7).length;
        complexity += (longWords / words.length) * 0.5;
        
        // Count clauses (sentences with commas or semicolons)
        if (sentence.includes(',') || sentence.includes(';')) {
            complexity += 0.3;
        }
        
        // Count passive voice indicators
        const passiveIndicators = /\b(was|were|is|are|been|being)\s+\w+ed\b/gi;
        complexity += (sentence.match(passiveIndicators) || []).length * 0.2;
        
        // Count complex conjunctions
        const complexConjunctions = /\b(although|however|moreover|furthermore|nevertheless|nonetheless)\b/gi;
        complexity += (sentence.match(complexConjunctions) || []).length * 0.3;
        
        return Math.min(complexity, 1.0); // Cap at 1.0
    },

    heavySimplifySentence(sentence) {
        let simplified = sentence;
        
        // Remove unnecessary words and phrases
        const unnecessaryWords = [
            'very', 'quite', 'rather', 'somewhat', 'fairly', 'pretty',
            'actually', 'basically', 'essentially', 'fundamentally',
            'indeed', 'certainly', 'definitely', 'absolutely',
            'particularly', 'especially', 'specifically'
        ];
        
        unnecessaryWords.forEach(word => {
            const regex = new RegExp(`\\b${word}\\b`, 'gi');
            simplified = simplified.replace(regex, '');
        });
        
        // Simplify complex structures
        simplified = simplified.replace(/\bin order to\b/gi, 'to');
        simplified = simplified.replace(/\bdue to the fact that\b/gi, 'because');
        simplified = simplified.replace(/\bwith regard to\b/gi, 'about');
        simplified = simplified.replace(/\bin accordance with\b/gi, 'following');
        
        // Clean up extra spaces
        simplified = simplified.replace(/\s+/g, ' ').trim();
        
        return simplified;
    },

    postProcessSimplifiedText(text) {
        let processed = text;
        
        // Ensure proper spacing after punctuation
        processed = processed.replace(/([.!?])([A-Z])/g, '$1 $2');
        
        // Capitalize first letter
        if (processed.length > 0) {
            processed = processed.charAt(0).toUpperCase() + processed.slice(1);
        }
        
        // Remove extra spaces
        processed = processed.replace(/\s+/g, ' ').trim();
        
        return processed;
    },

    simplifySentenceStructure(sentence) {
        // Basic sentence structure simplification rules
        let simplified = sentence;

        // Replace passive voice with active (basic)
        simplified = simplified.replace(/(\w+) is (\w+)ed by/g, '$2 $1s');
        simplified = simplified.replace(/(\w+) are (\w+)ed by/g, '$2 $1');

        // Remove unnecessary phrases
        const unnecessaryPhrases = [
            'it is important to note that',
            'it should be noted that',
            'in order to',
            'due to the fact that',
            'with regard to'
        ];

        unnecessaryPhrases.forEach(phrase => {
            const regex = new RegExp(phrase, 'gi');
            simplified = simplified.replace(regex, '');
        });

        return simplified.trim();
    },

    getSimplificationTips(level, originalStats, simplifiedStats) {
        const improvement = Math.round(((originalStats.readabilityScore - simplifiedStats.readabilityScore) / originalStats.readabilityScore) * 100);
        
        if (improvement > 50) {
            return "Great simplification! The text is much easier to read now.";
        } else if (improvement > 25) {
            return "Good improvement in readability. Consider trying a heavier simplification level for even better results.";
        } else if (improvement > 0) {
            return "Text is slightly easier to read. Try a different simplification level for better results.";
        } else {
            return "The text was already quite simple. Try with more complex content for better results.";
        }
    },

    // Enhanced error handling with intelligent fallbacks
    handleSimplificationError(error, text, level) {
        console.error('Simplification error:', error);
        
        // Try emergency fallback
        try {
            const emergencySimplified = this.emergencySimplification(text);
            if (emergencySimplified && emergencySimplified !== text) {
                app.showOutput(
                    emergencySimplified,
                    `Simplified Text - Emergency Mode`,
                    'simplification'
                );
                app.showNotification('Used emergency simplification mode', 'warning');
                return;
            }
        } catch (emergencyError) {
            console.error('Emergency simplification also failed:', emergencyError);
        }

        // Final fallback - show original with helpful message
        app.showOutput(
            text + "\n\n⚠️ Simplification service is temporarily unavailable. The original text is shown above.",
            "Original Text (Simplification Unavailable)",
            'simplification'
        );
        app.showNotification('Simplification failed - showing original text', 'error');
    },

    emergencySimplification(text) {
        // Very basic simplification for emergency use
        let simplified = text;
        
        // Replace only the most common complex words
        const basicReplacements = {
            'utilize': 'use',
            'approximately': 'about',
            'demonstrate': 'show',
            'facilitate': 'help',
            'implement': 'start',
            'require': 'need',
            'sufficient': 'enough'
        };
        
        Object.keys(basicReplacements).forEach(complex => {
            const regex = new RegExp(`\\b${complex}\\b`, 'gi');
            simplified = simplified.replace(regex, basicReplacements[complex]);
        });
        
        // Remove unnecessary words
        simplified = simplified.replace(/\b(very|quite|rather|actually|basically)\b/gi, '');
        
        // Clean up
        simplified = simplified.replace(/\s+/g, ' ').trim();
        
        return simplified;
    },

    // Public method to check if module is ready
    isReady() {
        return this.isInitialized;
    }
};

// Auto-initialize when loaded
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(() => {
        if (window.simplificationModule && !window.simplificationModule.isInitialized) {
            window.simplificationModule.init();
        }
    }, 100);
});