import React from "react";
import { SafeAreaView, StatusBar, StyleSheet, Text, View, Pressable, FlatList } from "react-native";

const chats = [
  { id: "welcome", initials: "SC", name: "Welcome to Smart Chat", message: "Your conversations will appear here.", time: "Now" },
  { id: "start", initials: "HI", name: "Getting started", message: "Private chats, groups and status updates.", time: "" }
];

export default function App() {
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#F7FAF9" />
      <View style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>YOUR SPACE TO CONNECT</Text>
            <Text style={styles.title}>Smart Chat</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Profile" style={styles.profile}>
            <Text style={styles.profileText}>S</Text>
          </Pressable>
        </View>
        <View style={styles.search}>
          <Text style={styles.searchIcon}>⌕</Text>
          <Text style={styles.searchText}>Search conversations</Text>
        </View>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Messages</Text>
          <Text style={styles.muted}>Your recent chats</Text>
        </View>
        <FlatList
          data={chats}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Pressable style={styles.chatRow} accessibilityRole="button">
              <View style={styles.avatar}><Text style={styles.avatarText}>{item.initials}</Text></View>
              <View style={styles.chatBody}>
                <View style={styles.chatHeading}>
                  <Text style={styles.chatName}>{item.name}</Text>
                  <Text style={styles.time}>{item.time}</Text>
                </View>
                <Text style={styles.preview} numberOfLines={1}>{item.message}</Text>
              </View>
            </Pressable>
          )}
        />
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>A fresh start</Text>
          <Text style={styles.noticeText}>Sign-in and live messaging will be connected in the next development step.</Text>
        </View>
        <View style={styles.nav}>
          <Text style={styles.active}>Chats</Text>
          <Text style={styles.navItem}>Updates</Text>
          <Text style={styles.navItem}>Calls</Text>
          <Text style={styles.navItem}>Settings</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F7FAF9" },
  page: { flex: 1, paddingHorizontal: 20, paddingTop: 14 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 22 },
  eyebrow: { color: "#71817C", fontSize: 10, fontWeight: "700", letterSpacing: 1.5, marginBottom: 5 },
  title: { color: "#12231F", fontSize: 29, fontWeight: "800", letterSpacing: -0.8 },
  profile: { width: 44, height: 44, borderRadius: 16, backgroundColor: "#DDF3EA", alignItems: "center", justifyContent: "center" },
  profileText: { color: "#087B57", fontSize: 17, fontWeight: "800" },
  search: { height: 50, borderRadius: 16, backgroundColor: "#EDF2F0", flexDirection: "row", alignItems: "center", paddingHorizontal: 16, marginBottom: 28 },
  searchIcon: { color: "#71817C", fontSize: 23, marginRight: 10 },
  searchText: { color: "#87938F", fontSize: 14 },
  section: { marginBottom: 12 },
  sectionTitle: { color: "#172923", fontSize: 19, fontWeight: "800" },
  muted: { color: "#8A9691", fontSize: 12, marginTop: 3 },
  chatRow: { flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#E9EFEC" },
  avatar: { width: 52, height: 52, borderRadius: 18, backgroundColor: "#DDF3EA", alignItems: "center", justifyContent: "center", marginRight: 13 },
  avatarText: { color: "#087B57", fontWeight: "800", fontSize: 15 },
  chatBody: { flex: 1 },
  chatHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 5 },
  chatName: { color: "#172923", fontSize: 14, fontWeight: "700", flex: 1 },
  time: { color: "#94A09B", fontSize: 11, marginLeft: 8 },
  preview: { color: "#87938F", fontSize: 12 },
  notice: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 18, marginTop: 12, borderWidth: 1, borderColor: "#E9EFEC" },
  noticeTitle: { color: "#172923", fontSize: 14, fontWeight: "800", marginBottom: 6 },
  noticeText: { color: "#7D8B85", fontSize: 12, lineHeight: 19 },
  nav: { flexDirection: "row", justifyContent: "space-around", paddingVertical: 17, borderTopWidth: 1, borderTopColor: "#E8EFEB", marginTop: "auto" },
  active: { color: "#087B57", fontWeight: "800", fontSize: 12 },
  navItem: { color: "#8B9892", fontWeight: "600", fontSize: 12 }
});
