import { StyleSheet } from '@react-pdf/renderer';

export const pdfStyles = StyleSheet.create({
    page: {
        flexDirection: 'column',
        backgroundColor: '#FFFFFF',
        padding: 30,
        fontFamily: 'Helvetica',
    },
    header: {
        textAlign: 'center',
        color: '#666666',
        fontSize: 10,
        borderBottomWidth: 1,
        borderBottomStyle: 'solid',
        borderBottomColor: '#CCCCCC',
        paddingBottom: 5,
        marginBottom: 20,
    },
    footer: {
        textAlign: 'center',
        color: '#666666',
        fontSize: 10,
        borderTopWidth: 1,
        borderTopStyle: 'solid',
        borderTopColor: '#CCCCCC',
        paddingTop: 5,
        marginTop: 20,
    },
    profileSection: {
        flexDirection: 'row',
        marginBottom: 20,
        alignItems: 'flex-start',
    },
    profileImage: {
        width: 80,
        height: 80,
        borderRadius: 40,
        marginRight: 20,
    },
    profileInfo: {
        flex: 1,
    },
    name: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#2C3E50',
        marginBottom: 5,
    },
    headline: {
        fontSize: 14,
        color: '#0077B5',
        marginBottom: 3,
    },
    location: {
        fontSize: 12,
        color: '#666666',
        marginBottom: 10,
    },
    section: {
        marginBottom: 20,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#2C3E50',
        marginBottom: 10,
        borderBottomWidth: 2,
        borderBottomStyle: 'solid',
        borderBottomColor: '#0077B5',
        paddingBottom: 3,
    },
    summary: {
        fontSize: 11,
        lineHeight: 1.5,
        color: '#444444',
        textAlign: 'justify',
    },
    experienceItem: {
        marginBottom: 15,
    },
    jobTitle: {
        fontSize: 13,
        fontWeight: 'bold',
        color: '#2C3E50',
        marginBottom: 2,
    },
    company: {
        fontSize: 12,
        color: '#0077B5',
        marginBottom: 2,
    },
    duration: {
        fontSize: 10,
        color: '#666666',
        marginBottom: 5,
    },
    description: {
        fontSize: 10,
        lineHeight: 1.4,
        color: '#444444',
        textAlign: 'justify',
    },
    educationItem: {
        marginBottom: 12,
    },
    degree: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#2C3E50',
        marginBottom: 2,
    },
    school: {
        fontSize: 11,
        color: '#0077B5',
        marginBottom: 2,
    },
    year: {
        fontSize: 10,
        color: '#666666',
    },
    skillsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
    },
    skill: {
        fontSize: 10,
        backgroundColor: '#F8F9FA',
        color: '#2C3E50',
        padding: 4,
        margin: 2,
        borderRadius: 3,
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: '#E9ECEF',
    },
});