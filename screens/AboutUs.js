import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Linking,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { theme } from "../theme/theme";

const AboutUs = () => {
  const features = [
    {
      icon: "bell-alert",
      title: "Real-time Alerts",
      description:
        "Get instant notifications about flood warnings in your area",
    },
    {
      icon: "account-group",
      title: "Community Network",
      description:
        "Connect with your community for emergency support and updates",
    },
    {
      icon: "map-marker-radius",
      title: "Relief Centers",
      description:
        "Find nearby relief centers and safe zones during emergencies",
    },
    {
      icon: "phone-in-talk",
      title: "Emergency Response",
      description: "Quick access to emergency contacts and assistance",
    },
  ];

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.appName}>FloodGuard</Text>
        <Text style={styles.version}>Version 1.0.0</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <Text style={styles.description}>
          FloodGuard is your comprehensive flood management companion, designed
          to keep you and your community safe during flood emergencies. Our app
          provides real-time alerts, emergency assistance, and community support
          features to help you stay prepared and protected.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Key Features</Text>
        {features.map((feature, index) => (
          <View key={index} style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <MaterialCommunityIcons
                name={feature.icon}
                size={24}
                color={theme.colors.primary}
              />
            </View>
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>{feature.title}</Text>
              <Text style={styles.featureDescription}>
                {feature.description}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contact Us</Text>
        <Text style={styles.contactText}>
          For support or inquiries, reach out to us at:
        </Text>
        <Text style={styles.email}>support@floodguard.com</Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  header: {
    alignItems: "center",
    padding: 24,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: 16,
  },
  appName: {
    fontSize: 24,
    fontWeight: "bold",
    color: theme.colors.text,
    marginBottom: 4,
  },
  version: {
    fontSize: 14,
    color: theme.colors.darkGray,
  },
  section: {
    padding: 20,
    backgroundColor: "#fff",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: theme.colors.text,
    marginBottom: 12,
  },
  description: {
    fontSize: 15,
    color: theme.colors.darkGray,
    lineHeight: 24,
    textAlign: "justify",
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: `${theme.colors.primary}15`,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  featureContent: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: theme.colors.text,
    marginBottom: 4,
  },
  featureDescription: {
    fontSize: 14,
    color: theme.colors.darkGray,
    lineHeight: 20,
  },
  contactText: {
    fontSize: 15,
    color: theme.colors.darkGray,
    marginBottom: 8,
  },
  email: {
    fontSize: 16,
    color: theme.colors.blue,
    fontWeight: "500",
  },
  footer: {
    padding: 20,
    alignItems: "center",
  },
  copyright: {
    fontSize: 14,
    color: theme.colors.darkGray,
  },
});

export default AboutUs;
