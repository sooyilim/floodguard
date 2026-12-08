import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { theme } from "../theme/theme";
import BackButton from "../components/backButton";

const FAQs = () => {
  const [expandedIndex, setExpandedIndex] = useState(null);

  const faqs = [
    {
      question: "What is FloodGuard?",
      answer:
        "FloodGuard is a mobile application designed to provide real-time flood monitoring, alerts, and emergency management services. It helps residents stay safe, report flood conditions, and find the nearest relief centers during a flood event.",
    },
    {
      question: "I forgot my password. How can I reset it?",
      answer:
        "On the login screen, tap Forgot Password. Enter your registered email address, and we will send you a link to create a new password.",
    },
    {
      question: "Why do I need to provide details like mobility status and health conditions?",
      answer:
        "This information is used to calculate your Priority Score. In an emergency, individuals with higher needs (e.g., those with disabilities, chronic illnesses, or the elderly) are prioritized for assignment to the nearest and most suitable relief centers. Your data is kept secure and confidential.",
    },
    {
      question: "How can I update my personal information or emergency contacts?",
      answer:
        "Go to the Profile section of the app. You can edit your details and manage your emergency contact list there at any tim",
    },
    {
      question: "How often is the flood data updated?",
      answer:
        "Flood data and risk levels are updated in real-time based on reports from other users and weather API integrations.",
    },
    {
      question: "What does my Total Risk Score mean?",
      answer:
        "Your Total Risk Score is a combination of your personal Priority Score (from your profile), the Flood Severity in your area, and your Exposure to the flood. A higher score means you are at greater risk and will be prioritized for assistance.",
    },
    {
      question: "I received a flood alert. What should I do?",
      answer:
        "Please take all alerts seriously. Check the app's map and Flood Monitoring section for details on the affected areas. If you are in or near a flood zone, review evacuation guidelines and be prepared to move to your assigned relief center if instructed.",
    },
    {
      question: "How do I report a flood?",
      answer:
        "Tap the Flood Reporting button on the main screen. Select the flood coverage area, water level, add a description, and your location. You can also attach photos. Your report will be sent to the Command Center for review.",
    },
    {
      question: "Why can't I see my flood report on the community feed?",
      answer:
        "All reports are reviewed and verified by the Command Center before being published to the community feed to prevent misinformation. Please allow some time for this process.",
    },
    {
      question: "How am I assigned to a relief center?",
      answer:
        "The system automatically assigns you to the most suitable relief center based on your risk score, the center's proximity, and its current capacity. This ensures those in greatest need get access first.",
    },
    {
      question: "What does my relief center assignment status mean?",
      answer:
        "Pending: You have been assigned but have not confirmed you are coming. On The Way: You have confirmed you are evacuating to the center. Arrived: Relief center staff have confirmed your arrival.",
    },
    {
      question: "How can I share this app with friends and family?",
      answer:
        "Go to Settings and tap on 'Share App'. You can share the app through various platforms like WhatsApp, SMS, or email. Sharing this app helps build a stronger community network for flood alerts and emergency assistance. The more people in your area using the app, the more effective our flood warning and assistance system becomes.",
    },
  ];

  const toggleExpand = (index) => {
    setExpandedIndex(expandedIndex === index ? null : index);
  };

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {faqs.map((faq, index) => (
          <TouchableOpacity
            key={index}
            style={styles.faqItem}
            onPress={() => toggleExpand(index)}
          >
            <View style={styles.questionContainer}>
              <Text style={styles.question}>{faq.question}</Text>
              <MaterialCommunityIcons
                name={expandedIndex === index ? "chevron-up" : "chevron-down"}
                size={24}
                color={theme.colors.primary}
              />
            </View>
            {expandedIndex === index && (
              <Text style={styles.answer}>{faq.answer}</Text>
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  faqItem: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 3.84,
    elevation: 5,
  },
  questionContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  question: {
    fontSize: 16,
    fontWeight: "600",
    color: theme.colors.text,
    flex: 1,
    marginRight: 8,
  },
  answer: {
    fontSize: 14,
    color: theme.colors.darkGray,
    marginTop: 12,
    lineHeight: 20,
    textAlign: "justify",
    marginRight: 25,
  },
});

export default FAQs;
