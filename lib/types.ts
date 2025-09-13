export interface ProfileData {
    name: string;
    headline: string;
    location: string;
    summary: string;
    profilePicture: string | null;
    experience: Experience[];
    education: Education[];
    skills: string[];
}

export interface Experience {
    title: string;
    company: string;
    duration: string;
    description: string;
}

export interface Education {
    degree: string;
    school: string;
    year: string;
}

export interface ScraperRequest {
    linkedinUrl: string;
}

export interface ApiResponse<T> {
    profile?: T;
    error?: string;
}

export interface ScrapingConfig {
    headless: boolean;
    timeout: number;
    userAgent: string;
}