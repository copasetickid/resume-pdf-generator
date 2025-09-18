'use client';

import React from 'react';
import { Document, Page, Text, View, PDFDownloadLink, Image } from '@react-pdf/renderer';
import { ProfileData } from '@/lib/types';
import { pdfStyles as styles } from './PdfStyles';

interface PdfGeneratorProps {
    profileData: ProfileData;
}

// PDF Document Component
const ResumePDF: React.FC<{ profileData: ProfileData }> = ({ profileData }) => (
    <Document>
        <Page size="A4" style={styles.page}>
            {/* Header */}
            <View style={styles.header} fixed>
                <Text>{profileData.name} - Professional Resume</Text>
            </View>

            {/* Profile Section */}
            <View style={styles.profileSection}>
                {profileData.profilePicture && (
                    <Image
                        style={styles.profileImage}
                        src={profileData.profilePicture}
                    />
                )}
                <View style={styles.profileInfo}>
                    <Text style={styles.name}>{profileData.name}</Text>
                    <Text style={styles.headline}>{profileData.headline}</Text>
                    <Text style={styles.location}>{profileData.location}</Text>
                </View>
            </View>

            {/* Summary Section */}
            {profileData.summary && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Professional Summary</Text>
                    <Text style={styles.summary}>{profileData.summary}</Text>
                </View>
            )}

            {/* Experience Section */}
            {profileData.experience && profileData.experience.length > 0 && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Professional Experience</Text>
                    {profileData.experience.map((exp, index) => (
                        <View key={index} style={styles.experienceItem}>
                            <Text style={styles.jobTitle}>{exp.title}</Text>
                            <Text style={styles.company}>{exp.company}</Text>
                            <Text style={styles.duration}>{exp.duration}</Text>
                            {exp.description && (
                                <Text style={styles.description}>{exp.description}</Text>
                            )}
                        </View>
                    ))}
                </View>
            )}

            {/* Education Section */}
            {profileData.education && profileData.education.length > 0 && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Education</Text>
                    {profileData.education.map((edu, index) => (
                        <View key={index} style={styles.educationItem}>
                            <Text style={styles.degree}>{edu.degree}</Text>
                            <Text style={styles.school}>{edu.school}</Text>
                            <Text style={styles.year}>{edu.year}</Text>
                        </View>
                    ))}
                </View>
            )}

            {/* Skills Section */}
            {profileData.skills && profileData.skills.length > 0 && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Technical Skills</Text>
                    <View style={styles.skillsContainer}>
                        {profileData.skills.map((skill, index) => (
                            <Text key={index} style={styles.skill}>
                                {skill}
                            </Text>
                        ))}
                    </View>
                </View>
            )}

            {/* Footer */}
            <View style={styles.footer} fixed>
                <Text>Generated from LinkedIn Profile • {new Date().toLocaleDateString()}</Text>
            </View>
        </Page>
    </Document>
);

// Main PDF Generator Component
const PdfGenerator: React.FC<PdfGeneratorProps> = ({ profileData }) => {
    return (
        <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-4">Download Professional Resume</h3>

            <div className="space-y-3">
                <p className="text-gray-600">
                    Your LinkedIn profile has been processed. Download your professional resume below:
                </p>

                <PDFDownloadLink
                    document={<ResumePDF profileData={profileData} />}
                    fileName={`${profileData.name.replace(/\s+/g, '_')}_Resume.pdf`}
                    className="inline-block bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
                >
                    {({ blob, url, loading, error }) => {
                        console.log('PDFDownloadLink state:', { blob, url, loading, error });

                        if (error) {
                            console.error('PDF generation error:', error);
                            return 'Error generating PDF';
                        }

                        if (loading) {
                            return 'Generating PDF...';
                        }

                        return 'Download Resume PDF';
                    }}
                </PDFDownloadLink>

                <div className="text-sm text-gray-500">
                    <p>• Professional layout with headers and footers</p>
                    <p>• Includes profile picture, experience, and education</p>
                    <p>• Ready for job applications</p>
                </div>
            </div>
        </div>
    );
};

export default PdfGenerator;