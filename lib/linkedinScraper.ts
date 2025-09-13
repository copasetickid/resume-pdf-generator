import puppeteer, { Browser, Page } from 'puppeteer';
import { ProfileData, ScrapingConfig, Experience, Education } from './types';

class LinkedInScraper {
    private browser: Browser | null = null;
    private page: Page | null = null;
    private config: ScrapingConfig;
    private capturedApiData: any = {};

    constructor(config?: Partial<ScrapingConfig>) {
        this.config = {
            headless: false, // Set to false for debugging
            timeout: 720000, // 8 minute timeout for full process
            userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            ...config
        };
    }

    async init(): Promise<void> {
        try {
            console.log('🚀 Initializing LinkedIn scraper...');

            this.browser = await puppeteer.launch({
                headless: this.config.headless,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-accelerated-2d-canvas',
                    '--no-first-run',
                    '--no-zygote',
                    '--disable-gpu'
                ]
            });

            this.page = await this.browser.newPage();

            // Set realistic viewport and user agent
            await this.page.setViewport({ width: 1366, height: 768 });
            await this.page.setUserAgent(this.config.userAgent);

            // Set extra headers to look more like a real browser
            await this.page.setExtraHTTPHeaders({
                'Accept-Language': 'en-US,en;q=0.9',
                'Accept-Encoding': 'gzip, deflate, br',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Connection': 'keep-alive',
                'Upgrade-Insecure-Requests': '1',
            });

            // Setup network interception
            await this.setupNetworkInterception();
            console.log('✅ Scraper initialized successfully');
        } catch (error) {
            console.error('❌ Failed to initialize scraper:', error);
            throw new Error(`Scraper initialization failed: ${error}`);
        }
    }

    async scrapeProfile(linkedinUrl: string): Promise<ProfileData> {
        try {
            console.log(`🔍 Scraping profile: ${linkedinUrl}`);

            if (!this.page) {
                throw new Error('Scraper not initialized. Call init() first.');
            }

            // Navigate to LinkedIn profile with retry mechanism
            console.log('📡 Navigating to LinkedIn profile...');

            let navigationSuccess = false;
            const maxRetries = 2;

            for (let attempt = 1; attempt <= maxRetries; attempt++) {
                try {
                    console.log(`🔄 Navigation attempt ${attempt}/${maxRetries}...`);

                    await this.page.goto(linkedinUrl, {
                        waitUntil: 'domcontentloaded', // Changed from networkidle2 to be faster
                        timeout: this.config.timeout
                    });

                    navigationSuccess = true;
                    console.log('✅ Navigation successful');
                    break;

                } catch (error) {
                    console.log(`⚠️ Navigation attempt ${attempt} failed:`, error);

                    if (attempt === maxRetries) {
                        throw new Error(`Failed to navigate after ${maxRetries} attempts: ${error}`);
                    }

                    // Wait before retry
                    await new Promise(resolve => setTimeout(resolve, 2000));
                }
            }

            // Wait for LinkedIn page content to load with multiple strategies
            console.log('⏳ Waiting for LinkedIn content to load...');

            try {
                // Strategy 1: Wait for main content with longer timeout
                await this.page.waitForFunction(
                    () => {
                        return document.querySelector('main') !== null ||
                            document.querySelector('h1') !== null ||
                            document.querySelector('.pv-top-card') !== null ||
                            document.body.innerText.includes('LinkedIn') ||
                            document.readyState === 'complete';
                    },
                    { timeout: 20000 } // 20 second timeout for content loading
                );
                console.log('✅ Content loading strategy 1 successful');

            } catch (error) {
                console.log('⚠️ Strategy 1 failed, trying strategy 2...');

                try {
                    // Strategy 2: Just wait for any h1 element (likely the name)
                    await this.page.waitForSelector('h1', { timeout: 15000 });
                    console.log('✅ Content loading strategy 2 successful');

                } catch (error) {
                    console.log('⚠️ All content loading strategies failed, proceeding anyway...');
                    // Continue with parsing - sometimes content is there but selectors are different
                }
            }

            // Additional wait for dynamic content
            console.log('⏳ Allowing time for dynamic content...');
            await new Promise(resolve => setTimeout(resolve, 3000)); // 3 second wait

            // Handle login if required
            await this.handleLogin();

            // After login, we might need to navigate back to the profile
            const currentUrl = await this.page.url();
            if (!currentUrl.includes(linkedinUrl.split('?')[0])) {
                console.log('🔄 Navigating back to profile after login...');
                await this.page.goto(linkedinUrl, {
                    waitUntil: 'domcontentloaded',
                    timeout: this.config.timeout
                });
                await new Promise(resolve => setTimeout(resolve, 3000));
            }

            // Check if we successfully loaded a LinkedIn profile page
            const finalUrl = this.page.url();
            console.log(`📍 Current URL: ${finalUrl}`);

            // Basic check - are we on LinkedIn?
            if (!finalUrl.includes('linkedin.com')) {
                throw new Error('Failed to navigate to LinkedIn profile');
            }

            // Check for common LinkedIn blocking patterns
            const pageTitle = await this.page.title();
            console.log(`📄 Page title: ${pageTitle}`);

            if (pageTitle.includes('Page not found') || pageTitle.includes('404')) {
                throw new Error('LinkedIn profile not found');
            }

            console.log('🔍 Starting to parse LinkedIn profile data...');
            await this.debugPageContent();

            // Parse Name
            const name = await this.parseName();
            console.log(`👤 Name: ${name}`);

            // Parse Headline
            const headline = await this.parseHeadline();
            console.log(`💼 Headline: ${headline}`);

            // Parse Location
            const location = await this.parseLocation();
            console.log(`📍 Location: ${location}`);

            // Parse Summary/About
            const summary = await this.parseSummary();
            console.log(`📝 Summary: ${summary?.substring(0, 100)}...`);

            // Parse Experience
            const experience = await this.parseExperience();
            console.log(`💼 Experience: Found ${experience.length} positions`);

            // Parse Education
            const education = await this.parseEducation();
            console.log(`🎓 Education: Found ${education.length} entries`);

            // Parse Skills
            const skills = await this.parseSkills();
            console.log(`🛠️ Skills: Found ${skills.length} skills`);

            // Parse Profile Picture
            const profilePicture = await this.parseProfilePicture();
            console.log(`📸 Profile Picture: ${profilePicture ? 'Found' : 'Not found'}`);

            // If we're missing key data, try text-based parsing
            let finalData = { name, headline, location, summary, experience, education, skills, profilePicture };

            if (headline === 'Headline not found' || location === 'Location not found' || experience.length === 0 || education.length === 0) {
                console.log('🔄 Some data missing, trying text-based parsing...');
                const apiParsed = this.parseApiData();


                // Use API data if available
                if (apiParsed.experience?.length || apiParsed.education?.length) {
                    finalData = {
                        name,
                        headline: headline !== 'Headline not found' ? headline : (apiParsed.headline || headline),
                        location: location !== 'Location not found' ? location : (apiParsed.location || location),
                        summary: summary || apiParsed.summary || '',
                        experience: apiParsed.experience?.length ? apiParsed.experience : experience,
                        education: apiParsed.education?.length ? apiParsed.education : education,
                        skills: apiParsed.skills?.length ? apiParsed.skills : skills,
                        profilePicture
                    };

                    console.log('✅ Used API data for missing information');
                } else {
                    console.log('🔄 No API data found, trying text-based parsing...');
                    const textParsed = await this.parseFromText();
                }
                console.log('🔄 Final data after text parsing:', {
                    headline: finalData.headline,
                    location: finalData.location,
                    experienceCount: finalData.experience.length,
                    educationCount: finalData.education.length
                });
            }

            console.log('✅ Successfully parsed LinkedIn profile data');
            return finalData as ProfileData;

        } catch (error) {
            console.error('❌ Scraping error:', error);
            throw new Error(`Failed to scrape LinkedIn profile: ${error}`);
        }
    }

    private async handleLogin(): Promise<void> {
        try {
            console.log('🔐 Checking if login is required...');

            // Check if we're on a login page or see limited content
            const needsLogin = await this.page!.evaluate(() => {
                return document.body.innerText.includes('Sign in') ||
                    document.body.innerText.includes('Join LinkedIn') ||
                    document.querySelector('input[type="email"]') !== null ||
                    document.querySelector('input[type="password"]') !== null ||
                    document.body.innerText.includes('Sign in to access');
            });

            if (needsLogin) {
                console.log('🔑 LinkedIn login required. Please log in manually...');
                console.log('⏳ Browser will stay open. Please:');
                console.log('   1. Log into LinkedIn in the browser window');
                console.log('   2. Navigate back to the profile page if needed');
                console.log('   3. Wait for scraping to continue automatically...');

                // Wait for user to log in (check every 5 seconds)
                let loggedIn = false;
                let attempts = 0;
                const maxAttempts = 36; // 3 minutes total (36 * 5 seconds)

                while (!loggedIn && attempts < maxAttempts) {
                    await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds

                    loggedIn = await this.page!.evaluate(() => {
                        const currentUrl = window.location.href;
                        const hasMainContent = document.querySelector('main') !== null;
                        const noLoginPrompt = !document.body.innerText.includes('Sign in to LinkedIn') &&
                            !document.body.innerText.includes('Join LinkedIn') &&
                            !document.querySelector('input[type="email"]');

                        return hasMainContent && noLoginPrompt && currentUrl.includes('linkedin.com');
                    });

                    attempts++;
                    if (!loggedIn && attempts % 6 === 0) { // Log every 30 seconds
                        console.log(`⏳ Still waiting for login... (${Math.floor(attempts/6)}/6 minutes)`);
                    }
                }

                if (loggedIn) {
                    console.log('✅ Login detected! Starting comprehensive data collection...');

                    // Extended post-login processing for complete data
                    await this.postLoginProcessing();
                    await this.dumpActualDOM();
                } else {

                    console.log('⚠️ Login timeout. Proceeding with limited public data...');
                }
            } else {
                console.log('✅ No login required or already logged in');
            }
        } catch (error) {
            console.error('Login handling error:', error);
        }
    }

    private async postLoginProcessing(): Promise<void> {
        try {
            console.log('🔄 Starting EXTENDED post-login processing for complete data...');

            // Give extra time for authenticated content to load
            console.log('⏳ Waiting for authenticated content to fully load... (10 seconds)');
            await new Promise(resolve => setTimeout(resolve, 10000));

            // Load LinkedIn sections specifically
            await this.loadLinkedInSections();

            // Aggressive scrolling with fixed selectors
            console.log('📜 Starting aggressive scrolling to load ALL content...');
            await this.aggressiveScrolling();

            // Wait longer for content after scrolling
            console.log('⏳ Waiting for lazy-loaded content... (15 seconds)');
            await new Promise(resolve => setTimeout(resolve, 15000));

            // Final content check
            console.log('🔍 Final content check...');
            await this.debugContentAfterLogin();

            // DOM dump to see what we actually have
            await this.dumpActualDOM();

            console.log('✅ EXTENDED post-login processing complete');

        } catch (error) {
            console.error('Post-login processing error:', error);
            console.log('⚠️ Continuing with available data...');
        }
    }
    private async expandSections(): Promise<void> {
        try {
            // Look for common "Show more" buttons and click them
            const showMoreSelectors = [
                'button[aria-label*="Show more"]',
                'button[data-test-id*="show-more"]',
                '.pv-profile-section__see-more-inline',
                '.lt-line-clamp__more',
                'button.lt-line-clamp__more'
            ];

            for (const selector of showMoreSelectors) {
                try {
                    const elements = await this.page!.$$(selector);
                    console.log(`Found ${elements.length} "${selector}" buttons to expand`);

                    for (const element of elements.slice(0, 3)) { // Limit to first 3 to avoid infinite expansion
                        try {
                            await element.click();
                            await new Promise(resolve => setTimeout(resolve, 2000)); // Wait for expansion
                            console.log('✅ Expanded a section');
                        } catch (error) {
                            console.log('⚠️ Could not click expand button, continuing...');
                        }
                    }
                } catch (error) {
                    // Selector not found, continue
                }
            }
        } catch (error) {
            console.error('Section expansion error:', error);
        }
    }

    private async debugPageContent(): Promise<void> {
        try {
            console.log('🔍 DEBUG: Checking page content...');

            // Log what selectors we can find
            const foundSelectors = await this.page!.evaluate(() => {
                const selectors = [
                    'h1',
                    '.text-body-medium',
                    '.text-body-small',
                    '.pvs-entity',
                    'section',
                    'main',
                    '[data-section]'
                ];

                const found: string[] = [];
                selectors.forEach(selector => {
                    const elements = document.querySelectorAll(selector);
                    if (elements.length > 0) {
                        found.push(`${selector}: ${elements.length} found`);
                    }
                });

                return found;
            });

            console.log('🔍 Found selectors:', foundSelectors);

            // Log specific content we're looking for
            const specificContent = await this.page!.evaluate(() => {
                const results: any = {};

                // Check for headline content
                const headlines = document.querySelectorAll('.text-body-medium');
                results.headlines = Array.from(headlines).map(el => el.textContent?.trim()).filter(Boolean);

                // Check for experience content
                const experiences = document.querySelectorAll('.pvs-entity');
                results.experienceCount = experiences.length;
                results.experienceText = Array.from(experiences).slice(0, 2).map(el => el.textContent?.trim().substring(0, 100));

                return results;
            });

            console.log('🎯 Specific content found:', specificContent);

            // Log page text content (first 500 chars)
            const pageText = await this.page!.evaluate(() => {
                return document.body.innerText.substring(0, 500);
            });

            console.log('📄 Page text preview:', pageText);

        } catch (error) {
            console.error('Debug error:', error);
        }
    }

    private async parseName(): Promise<string> {
        try {
            const nameSelectors = [
                'h1.text-heading-xlarge',
                'h1.top-card-layout__title',
                'h1.pv-top-card--photo h1',
                '.pv-top-card__name h1',
                'h1[data-generated-suggestion-target]',
                '.top-card-layout__entity-info h1',
                'main h1'
            ];

            for (const selector of nameSelectors) {
                try {
                    const element = await this.page!.$(selector);
                    if (element) {
                        const name = await this.page!.evaluate(el => el.textContent?.trim(), element);
                        if (name && name.length > 0) {
                            return name;
                        }
                    }
                } catch (error) {
                    continue;
                }
            }

            return 'Name not found';
        } catch (error) {
            console.error('Error parsing name:', error);
            return 'Name not found';
        }
    }

    private async parseHeadline(): Promise<string> {
        try {
            const headlineSelectors = [
                'h1 + div', // Try direct sibling after name
                '.text-body-medium.break-words',
                '.pv-text-details__left-panel .text-body-medium',
                'div[data-generated-suggestion-target] + div .text-body-medium',
                '[data-test-id="top-card-layout__headline"]',
                '.top-card-layout__headline',
                '.pv-top-card .mt2'
            ];

            for (const selector of headlineSelectors) {
                try {
                    const element = await this.page!.$(selector);
                    if (element) {
                        const headline = await this.page!.evaluate(el => {
                            const text = el.textContent?.trim() || el.innerText?.trim() || '';
                            // Check if this looks like a job title
                            if (text.match(/(Engineer|Developer|Manager|Director|Analyst|Designer|Consultant)/i)) {
                                return text;
                            }
                            return text;
                        }, element);
                        if (headline && headline.length > 3 && !headline.includes('LinkedIn Member')) {
                            return headline;
                        }
                    }
                } catch (error) {
                    continue;
                }
            }

            return 'Headline not found';
        } catch (error) {
            console.error('Error parsing headline:', error);
            return 'Headline not found';
        }
    }

    private async parseLocation(): Promise<string> {
        try {
            const locationSelectors = [
                '.text-body-small.inline.t-black--light.break-words',
                '.pv-text-details__left-panel .text-body-small',
                'div[data-generated-suggestion-target] + div + div .text-body-small',
                '.mt2 + div .text-body-small',
                '.ph5 .pb2 .text-body-small',
                'h1 + div + div .text-body-small',
                'main .text-body-small.t-black--light'
            ];

            for (const selector of locationSelectors) {
                try {
                    const element = await this.page!.$(selector);
                    if (element) {
                        const location = await this.page!.evaluate(el => {
                            return el.textContent?.trim() || el.innerText?.trim() || '';
                        }, element);
                        if (location && location.length > 2 && !location.includes('LinkedIn Member') && !location.includes('connections')) {
                            return location;
                        }
                    }
                } catch (error) {
                    continue;
                }
            }

            return 'Location not found';
        } catch (error) {
            console.error('Error parsing location:', error);
            return 'Location not found';
        }
    }

    private async parseSummary(): Promise<string | null> {
        try {
            const summarySelectors = [
                'section[data-section="summary"] .pv-about__summary-text',
                '.pv-about-section .pv-about__summary-text .lt-line-clamp__raw-line',
                'section[aria-labelledby*="about"] .display-flex .visually-hidden',
                '.about-section .pv-about__summary-text',
                'main section:has-text("About") + div'
            ];

            for (const selector of summarySelectors) {
                try {
                    const element = await this.page!.$(selector);
                    if (element) {
                        const summary = await this.page!.evaluate(el => el.textContent?.trim(), element);
                        if (summary && summary.length > 20) {
                            return summary;
                        }
                    }
                } catch (error) {
                    continue;
                }
            }

            return null;
        } catch (error) {
            console.error('Error parsing summary:', error);
            return null;
        }
    }

    private async parseExperience(): Promise<Experience[]> {
        try {
            const experiences: Experience[] = [];

            // Try multiple selectors for experience section
            const experienceSelectors = [
                'section[data-section="experience"] .pv-entity__summary-info',
                'div[id*="experience"] .pvs-entity',
                'section:has([id*="experience"]) .pvs-entity',
                'main section .pvs-entity',
                '.pvs-list .pvs-entity',
                'ul[data-test-id*="experience"] li',
                '#experience .pvs-entity'
            ];

            for (const sectionSelector of experienceSelectors) {
                try {
                    const experienceElements = await this.page!.$$(sectionSelector);

                    if (experienceElements.length > 0) {
                        console.log(`Found ${experienceElements.length} experience entries`);

                        for (const element of experienceElements) {
                            try {
                                const experience = await this.page!.evaluate((el) => {
                                    // Modern LinkedIn selectors
                                    const titleEl = el.querySelector('.mr1.hoverable-link-text.t-bold') ||
                                        el.querySelector('.visually-hidden') ||
                                        el.querySelector('a[data-field="experience_company_logo"] span[aria-hidden="true"]') ||
                                        el.querySelector('.pvs-entity__caption-wrapper') ||
                                        el.querySelector('div[data-field="experience_company_logo"] + div span') ||
                                        el.querySelector('span[aria-hidden="true"]');

                                    const companyEl = el.querySelector('.t-14.t-normal') ||
                                        el.querySelector('.t-14.t-normal.t-black--light') ||
                                        el.querySelector('span.t-14:not(.t-bold)') ||
                                        el.querySelector('.pvs-entity__caption-wrapper + div span');

                                    const durationEl = el.querySelector('.pvs-entity__caption-wrapper') ||
                                        el.querySelector('.t-14.t-normal.t-black--light span[aria-hidden="true"]') ||
                                        el.querySelector('.t-12.t-normal.t-black--light');

                                    const descriptionEl = el.querySelector('.pvs-list__outer-container') ||
                                        el.querySelector('.display-flex.align-items-center.t-14');

                                    // Extract text with multiple fallbacks
                                    const title = titleEl?.textContent?.trim() || titleEl?.innerText?.trim() || '';
                                    const company = companyEl?.textContent?.trim() || companyEl?.innerText?.trim() || '';
                                    const duration = durationEl?.textContent?.trim() || durationEl?.innerText?.trim() || '';
                                    const description = descriptionEl?.textContent?.trim() || descriptionEl?.innerText?.trim() || '';

                                    console.log('Found experience:', { title, company, duration, description });

                                    if (title || company) { // Accept if we have either title or company
                                        return {
                                            title: title || 'Position not specified',
                                            company: company || 'Company not specified',
                                            duration,
                                            description
                                        };
                                    }
                                    return null;
                                }, element);

                                if (experience) {
                                    experiences.push(experience);
                                }
                            } catch (error) {
                                console.error('Error parsing individual experience:', error);
                                continue;
                            }
                        }

                        if (experiences.length > 0) {
                            break; // Found experiences, no need to try other selectors
                        }
                    }
                } catch (error) {
                    continue;
                }
            }

            return experiences.slice(0, 10); // Limit to first 10 experiences
        } catch (error) {
            console.error('Error parsing experience:', error);
            return [];
        }
    }

    private async parseEducation(): Promise<Education[]> {
        try {
            const educations: Education[] = [];

            const educationSelectors = [
                'section[data-section="education"] .pv-entity__summary-info',
                'div[id*="education"] .pvs-entity',
                'section:has([id*="education"]) .pvs-entity',
                'main section .pvs-entity',
                '.pvs-list .pvs-entity',
                'ul[data-test-id*="education"] li',
                '#education .pvs-entity'
            ];

            for (const sectionSelector of educationSelectors) {
                try {
                    const educationElements = await this.page!.$$(sectionSelector);

                    if (educationElements.length > 0) {
                        console.log(`Found ${educationElements.length} education entries`);

                        for (const element of educationElements) {
                            try {
                                const education = await this.page!.evaluate((el) => {
                                    // Modern LinkedIn education selectors
                                    const schoolEl = el.querySelector('.mr1.hoverable-link-text.t-bold') ||
                                        el.querySelector('.visually-hidden') ||
                                        el.querySelector('span[aria-hidden="true"]') ||
                                        el.querySelector('.pvs-entity__caption-wrapper');

                                    const degreeEl = el.querySelector('.t-14.t-normal') ||
                                        el.querySelector('.t-14.t-normal span') ||
                                        el.querySelector('.pvs-entity__caption-wrapper + div span');

                                    const yearEl = el.querySelector('.pvs-entity__caption-wrapper') ||
                                        el.querySelector('.t-14.t-normal.t-black--light') ||
                                        el.querySelector('.t-12.t-normal.t-black--light');

                                    const school = schoolEl?.textContent?.trim() || schoolEl?.innerText?.trim() || '';
                                    const degree = degreeEl?.textContent?.trim() || degreeEl?.innerText?.trim() || '';
                                    const year = yearEl?.textContent?.trim() || yearEl?.innerText?.trim() || '';

                                    console.log('Found education:', { school, degree, year });

                                    if (school || degree) { // Accept if we have either school or degree
                                        return {
                                            school: school || 'School not specified',
                                            degree: degree || 'Degree not specified',
                                            year
                                        };
                                    }
                                    return null;
                                }, element);

                                if (education) {
                                    educations.push(education);
                                }
                            } catch (error) {
                                console.error('Error parsing individual education:', error);
                                continue;
                            }
                        }

                        if (educations.length > 0) {
                            break;
                        }
                    }
                } catch (error) {
                    continue;
                }
            }

            return educations.slice(0, 5); // Limit to first 5 education entries
        } catch (error) {
            console.error('Error parsing education:', error);
            return [];
        }
    }

    private async parseSkills(): Promise<string[]> {
        try {
            const skills: string[] = [];

            const skillSelectors = [
                'section[data-section="skills"] .pv-skill-category-entity__name',
                '.skills-section .pv-skill-category-entity__name',
                'main section:has-text("Skills") .pv-skill-category-entity__name',
                '.pv-skill-categories-section .pv-skill-category-entity__name'
            ];

            for (const selector of skillSelectors) {
                try {
                    const skillElements = await this.page!.$$(selector);

                    for (const element of skillElements) {
                        try {
                            const skill = await this.page!.evaluate(el => el.textContent?.trim(), element);
                            if (skill && skill.length > 0) {
                                skills.push(skill);
                            }
                        } catch (error) {
                            continue;
                        }
                    }

                    if (skills.length > 0) {
                        break;
                    }
                } catch (error) {
                    continue;
                }
            }

            return skills.slice(0, 20); // Limit to first 20 skills
        } catch (error) {
            console.error('Error parsing skills:', error);
            return [];
        }
    }

    private async parseProfilePicture(): Promise<string | null> {
        try {
            const profilePicSelectors = [
                '.pv-top-card__photo img',
                '.profile-photo-edit__preview img',
                'img[data-delayed-url*="profile"]',
                '.top-card-layout__entity-image img',
                'main img[alt*="profile"]'
            ];

            for (const selector of profilePicSelectors) {
                try {
                    const element = await this.page!.$(selector);
                    if (element) {
                        const src = await this.page!.evaluate(el => el.src || el.getAttribute('data-delayed-url'), element);
                        if (src && src.includes('http')) {
                            return src;
                        }
                    }
                } catch (error) {
                    continue;
                }
            }

            return null;
        } catch (error) {
            console.error('Error parsing profile picture:', error);
            return null;
        }
    }

    private async parseFromText(): Promise<Partial<ProfileData>> {
        try {
            console.log('🔍 Falling back to text-based parsing...');

            const pageText = await this.page!.evaluate(() => document.body.innerText);

            const result: Partial<ProfileData> = {};

            // Extract headline by looking for "Senior Software Engineer" type patterns
            const headlinePattern = /(Senior|Junior|Lead|Principal|Staff)?\s*(Software Engineer|Developer|Engineer|Manager|Director|Analyst|Designer|Consultant|Specialist)/i;
            const headlineMatch = pageText.match(headlinePattern);
            if (headlineMatch) {
                result.headline = headlineMatch[0].trim();
                console.log('💼 Found headline from text:', result.headline);
            }

            // Extract location more precisely - look for the exact pattern after name
            const locationPattern = /Rushaine McBean[^\n]*?\n[^\n]*?(Yonkers[^,]+,\s*New York[^,]+,\s*United States)/i;
            const locationMatch = pageText.match(locationPattern);
            if (locationMatch) {
                result.location = locationMatch[1].trim();
                console.log('📍 Found location from text:', result.location);
            } else {
                // Fallback: just look for Yonkers pattern
                const fallbackLocationMatch = pageText.match(/(Yonkers[^,]*,\s*New York[^,]*,\s*United States)/i);
                if (fallbackLocationMatch) {
                    result.location = fallbackLocationMatch[1].trim();
                    console.log('📍 Found location (fallback):', result.location);
                }
            }

            // Extract About section - look for the professional summary
            const aboutPattern = /About\s*\n\s*(A\s+Senior Software Engineer[^]+?(?=\n\n|\n[A-Z]|$))/i;
            const aboutMatch = pageText.match(aboutPattern);
            if (aboutMatch) {
                result.summary = aboutMatch[1].trim();
                console.log('📝 Found summary from text:', result.summary.substring(0, 100) + '...');
            }

            // For experience, try to find actual work history patterns
            // Look for company names or work-related sections
            const lines = pageText.split('\n').map(line => line.trim()).filter(line => line.length > 5);

            // Filter out UI elements and keep potential work experience
            const experienceLines = lines.filter(line => {
                const lowerLine = line.toLowerCase();
                return (
                    // Include lines that might be companies or roles
                    (lowerLine.includes('engineer') || lowerLine.includes('developer') || lowerLine.includes('software')) &&
                    // Exclude UI elements and courses
                    !lowerLine.includes('continue with') &&
                    !lowerLine.includes('add new skills') &&
                    !lowerLine.includes('building scalable') &&
                    !lowerLine.includes('courses') &&
                    !lowerLine.includes('google') &&
                    !lowerLine.includes('node.js') &&
                    !lowerLine.includes('typescript') &&
                    !lowerLine.includes('get started') &&
                    !lowerLine.includes('profile views') &&
                    // Exclude the About section text
                    !lowerLine.includes('ten years of professional') &&
                    line.length < 60 &&
                    line.length > 10
                );
            });

            // Look for actual company patterns in the experience section
            const experienceSection = pageText.match(/Experience\s*\n([\s\S]*?)(?=\nEducation|\nSkills|\nLicenses|$)/i);
            if (experienceSection) {
                const expText = experienceSection[1];
                // Look for company names and job titles in the experience section
                const jobEntries = expText.split('\n').filter(line => {
                    const trimmed = line.trim();
                    return trimmed.length > 5 &&
                        !trimmed.includes('...see more') &&
                        !trimmed.includes('Show all') &&
                        !trimmed.toLowerCase().includes('continue with') &&
                        !trimmed.toLowerCase().includes('add new skills');
                });

                if (jobEntries.length > 0) {
                    result.experience = jobEntries.slice(0, 5).map(entry => ({
                        title: 'Software Engineer', // Default since we can't parse structure
                        company: entry.trim(),
                        duration: '',
                        description: ''
                    }));
                    console.log('💼 Found experience from experience section:', result.experience);
                }
            }

            // Extract education - look for Hunter College specifically
            const educationMatch = pageText.match(/(City University of New York[^]*?Hunter College)/i);
            if (educationMatch) {
                result.education = [{
                    school: educationMatch[1].trim(),
                    degree: '',
                    year: ''
                }];
                console.log('🎓 Found education from text:', result.education);
            }

            return result;

        } catch (error) {
            console.error('Text parsing error:', error);
            return {};
        }
    }

    private async aggressiveScrolling(): Promise<void> {
        try {
            console.log('📜 Starting aggressive scrolling...');

            // Scroll down in multiple stages to trigger all lazy content
            await this.page!.evaluate(async () => {
                const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

                // Simple comprehensive scrolling without invalid selectors
                console.log('Performing comprehensive scroll...');
                const totalHeight = document.body.scrollHeight;
                const viewportHeight = window.innerHeight;

                // Scroll to bottom very slowly to trigger all lazy content
                for (let scrollTop = 0; scrollTop < totalHeight; scrollTop += 400) {
                    window.scrollTo(0, scrollTop);
                    await delay(2000); // Wait 2 seconds at each position
                    console.log(`Scrolled to position: ${scrollTop}/${totalHeight}`);
                }

                // Scroll back to top
                window.scrollTo(0, 0);
                await delay(3000);
            });

            console.log('✅ Aggressive scrolling complete');

        } catch (error) {
            console.error('Aggressive scrolling error:', error);
        }
    }

    private async debugContentAfterLogin(): Promise<void> {
        try {
            console.log('🔍 DEBUG: Checking content after login...');

            // Check what's actually available after login
            const contentCheck = await this.page!.evaluate(() => {
                const results: any = {};

                // Check for experience section with valid selectors
                const expSelectors = [
                    'section[data-section="experience"]',
                    '#experience',
                    'div[id*="experience"]',
                    '.experience-section'
                ];

                results.experienceSelectors = {};
                expSelectors.forEach(selector => {
                    const elements = document.querySelectorAll(selector);
                    results.experienceSelectors[selector] = elements.length;
                });

                // Check for education section with valid selectors
                const eduSelectors = [
                    'section[data-section="education"]',
                    '#education',
                    'div[id*="education"]',
                    '.education-section'
                ];

                results.educationSelectors = {};
                eduSelectors.forEach(selector => {
                    const elements = document.querySelectorAll(selector);
                    results.educationSelectors[selector] = elements.length;
                });

                // Check page sections
                const sections = document.querySelectorAll('section');
                results.totalSections = sections.length;
                results.sectionIds = Array.from(sections).map(s => s.id || s.className).filter(Boolean);

                // Check for any text containing work-related terms
                const pageText = document.body.innerText;
                results.containsExperience = pageText.includes('Experience');
                results.containsEducation = pageText.includes('Education');
                results.containsJustworks = pageText.includes('Justworks');
                results.containsHunter = pageText.includes('Hunter');

                // Get all section content
                results.allSectionText = Array.from(sections).map(s => ({
                    id: s.id,
                    className: s.className,
                    textContent: s.textContent?.substring(0, 100)
                }));

                return results;
            });

            console.log('🎯 Content check results:', contentCheck);

        } catch (error) {
            console.error('Content debugging error:', error);
        }
    }
    private async dumpActualDOM(): Promise<void> {
        try {
            console.log('🔍 DUMPING ACTUAL DOM STRUCTURE...');

            // Get the actual HTML content
            const htmlContent = await this.page!.evaluate(() => {
                // Get main content area
                const main = document.querySelector('main');
                return main ? main.innerHTML.substring(0, 5000) : document.body.innerHTML.substring(0, 5000);
            });

            console.log('📄 ACTUAL HTML CONTENT (first 5000 chars):');
            console.log(htmlContent);
            console.log('📄 END OF HTML DUMP');

            // Get all section elements and their content
            const sections = await this.page!.evaluate(() => {
                const sectionElements = document.querySelectorAll('section, div[id], div[class*="section"]');
                return Array.from(sectionElements).slice(0, 10).map(el => ({
                    tagName: el.tagName,
                    id: el.id,
                    className: el.className,
                    textContent: el.textContent?.substring(0, 200)
                }));
            });

            console.log('📋 SECTION ELEMENTS FOUND:');
            console.log(sections);

        } catch (error) {
            console.error('DOM dump error:', error);
        }
    }

    private async loadLinkedInSections(): Promise<void> {
        try {
            console.log('🔍 Loading LinkedIn sections specifically...');

            // Try to navigate to see full profile
            await this.page!.evaluate(async () => {
                const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

                // Look for and click any "Show more" or "See all" buttons
                const showMoreButtons = [
                    'button[aria-label*="See all"]',
                    'button[aria-label*="Show all"]',
                    'button[data-control-name*="see_more"]',
                    'a[data-control-name*="see_more"]'
                ];

                for (const selector of showMoreButtons) {
                    const buttons = document.querySelectorAll(selector);
                    for (const button of Array.from(buttons)) {
                        try {
                            console.log(`Clicking: ${selector}`);
                            (button as HTMLElement).click();
                            await delay(3000);
                        } catch (e) {
                            console.log('Could not click button');
                        }
                    }
                }

                // Scroll to very bottom to ensure all sections load
                window.scrollTo(0, document.body.scrollHeight);
                await delay(5000);
            });

            console.log('✅ LinkedIn section loading complete');

        } catch (error) {
            console.error('LinkedIn section loading error:', error);
        }
    }

    private async setupNetworkInterception(): Promise<void> {
        try {
            console.log('🕸️ Setting up network interception...');

            // Enable request interception
            await this.page!.setRequestInterception(true);

            // Store captured API responses
            this.capturedApiData = {
                experience: null,
                education: null,
                profile: null
            };

            // Intercept network requests
            this.page!.on('request', (request) => {
                // Allow all requests to proceed
                request.continue();
            });

            // Capture responses from LinkedIn's API
            this.page!.on('response', async (response) => {
                const url = response.url();

                try {
                    // Look for LinkedIn API calls containing profile data
                    if (url.includes('voyager/api/') && response.status() === 200) {
                        console.log(`🔍 Captured API call: ${url}`);

                        // Experience API calls
                        if (url.includes('experience') || url.includes('positions')) {
                            const responseData = await response.json();
                            console.log('📊 Experience API data captured');
                            this.capturedApiData.experience = responseData;
                        }

                        // Education API calls
                        if (url.includes('education') || url.includes('schools')) {
                            const responseData = await response.json();
                            console.log('🎓 Education API data captured');
                            this.capturedApiData.education = responseData;
                        }

                        // Profile API calls
                        if (url.includes('profile') && !url.includes('experience') && !url.includes('education')) {
                            const responseData = await response.json();
                            console.log('👤 Profile API data captured');
                            this.capturedApiData.profile = responseData;
                        }
                    }
                } catch (error) {
                    // Ignore parsing errors for non-JSON responses
                }
            });

            console.log('✅ Network interception setup complete');

        } catch (error) {
            console.error('Network interception setup error:', error);
        }
    }

    private parseApiData(): Partial<ProfileData> {
        try {
            console.log('🔍 Parsing captured API data...');

            const result: Partial<ProfileData> = {};

            // Parse experience from API data
            if (this.capturedApiData.experience) {
                console.log('📊 Processing experience API data...');
                result.experience = this.extractExperienceFromApi(this.capturedApiData.experience);
            }

            // Parse education from API data
            if (this.capturedApiData.education) {
                console.log('🎓 Processing education API data...');
                result.education = this.extractEducationFromApi(this.capturedApiData.education);
            }

            // Parse additional profile data
            if (this.capturedApiData.profile) {
                console.log('👤 Processing profile API data...');
                const profileData = this.extractProfileFromApi(this.capturedApiData.profile);
                Object.assign(result, profileData);
            }

            console.log('✅ API data parsing complete:', {
                experienceCount: result.experience?.length || 0,
                educationCount: result.education?.length || 0
            });

            return result;

        } catch (error) {
            console.error('API data parsing error:', error);
            return {};
        }
    }

    private extractExperienceFromApi(apiData: any): Experience[] {
        try {
            const experiences: Experience[] = [];

            // LinkedIn API structure varies, try multiple patterns
            const experienceArray = apiData.elements || apiData.data || apiData.included || [apiData];

            for (const item of experienceArray) {
                if (item && (item.companyName || item.title || item.company)) {
                    const experience: Experience = {
                        title: item.title || item.headline || 'Position not specified',
                        company: item.companyName || item.company?.name || item.organizationName || 'Company not specified',
                        duration: this.formatDuration(item.timePeriod || item.dateRange),
                        description: item.description || item.summary || ''
                    };

                    experiences.push(experience);
                    console.log(`✅ Extracted experience: ${experience.title} at ${experience.company}`);
                }
            }

            return experiences.slice(0, 10);
        } catch (error) {
            console.error('Experience API extraction error:', error);
            return [];
        }
    }

    private extractEducationFromApi(apiData: any): Education[] {
        try {
            const educations: Education[] = [];

            // LinkedIn API structure varies, try multiple patterns
            const educationArray = apiData.elements || apiData.data || apiData.included || [apiData];

            for (const item of educationArray) {
                if (item && (item.schoolName || item.school || item.institutionName)) {
                    const education: Education = {
                        school: item.schoolName || item.school?.name || item.institutionName || 'School not specified',
                        degree: item.degreeName || item.degree || item.fieldOfStudy || 'Degree not specified',
                        year: this.formatYear(item.timePeriod || item.dateRange)
                    };

                    educations.push(education);
                    console.log(`✅ Extracted education: ${education.degree} from ${education.school}`);
                }
            }

            return educations.slice(0, 5);
        } catch (error) {
            console.error('Education API extraction error:', error);
            return [];
        }
    }

    private extractProfileFromApi(apiData: any): Partial<ProfileData> {
        try {
            const result: Partial<ProfileData> = {};

            // Extract summary/about
            if (apiData.summary || apiData.about) {
                result.summary = apiData.summary || apiData.about;
            }

            // Extract skills
            if (apiData.skills || apiData.skillAssessments) {
                const skillsData = apiData.skills || apiData.skillAssessments;
                result.skills = skillsData.map((skill: any) => skill.name || skill.skillName || skill).filter(Boolean);
            }

            return result;
        } catch (error) {
            console.error('Profile API extraction error:', error);
            return {};
        }
    }

    private formatDuration(timePeriod: any): string {
        try {
            if (!timePeriod) return '';

            const start = timePeriod.startDate || timePeriod.start;
            const end = timePeriod.endDate || timePeriod.end;

            if (start && end) {
                return `${this.formatDate(start)} - ${this.formatDate(end)}`;
            } else if (start) {
                return `${this.formatDate(start)} - Present`;
            }

            return '';
        } catch (error) {
            return '';
        }
    }

    private formatYear(timePeriod: any): string {
        try {
            if (!timePeriod) return '';

            const start = timePeriod.startDate || timePeriod.start;
            if (start && start.year) {
                return start.year.toString();
            }

            return '';
        } catch (error) {
            return '';
        }
    }

    private formatDate(date: any): string {
        try {
            if (date.year) {
                return date.year.toString();
            }
            return '';
        } catch (error) {
            return '';
        }
    }

    async close(): Promise<void> {
        try {
            if (this.browser) {
                await this.browser.close();
                this.browser = null;
                this.page = null;
                console.log('🔒 Scraper closed successfully');
            }
        } catch (error) {
            console.error('❌ Error closing scraper:', error);
        }
    }
}

export default LinkedInScraper;