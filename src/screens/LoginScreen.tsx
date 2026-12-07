import { useState } from "react";
import {
    Image,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = () => {
    console.log("Login:", email, password);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.card}>
          {/* LOGO */}
          <View style={styles.logoContainer}>
            <Image
              source={require("../../assets/images/luminatrans.png")}
              style={styles.logoImage}
              resizeMode="contain"
            />

            <Text style={styles.tagline}>
              L E A R N • G R O W • B E L O N G
            </Text>
          </View>

          {/* TITLE */}
          <Text style={styles.title}>Welcome Back</Text>

          <Text style={styles.subtitle}>Sign in to continue to Lumina</Text>

          {/* EMAIL */}
          <View style={styles.inputContainer}>
            <Text style={styles.icon}>✉</Text>

            <TextInput
              style={styles.input}
              placeholder="Email address"
              placeholderTextColor="#999"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          {/* PASSWORD */}
          <View style={styles.inputContainer}>
            <Text style={styles.icon}>🔒</Text>

            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor="#999"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />

            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Text style={styles.eye}>{showPassword ? "◉" : "◌"}</Text>
            </TouchableOpacity>
          </View>

          {/* FORGOT PASSWORD */}
          <TouchableOpacity style={styles.forgotContainer}>
            <Text style={styles.forgot}>Forgot password?</Text>
          </TouchableOpacity>

          {/* SIGN IN */}
          <TouchableOpacity
            style={styles.loginButton}
            onPress={handleLogin}
            activeOpacity={0.8}
          >
            <Text style={styles.loginText}>Sign In</Text>
          </TouchableOpacity>

          {/* DIVIDER */}
          <View style={styles.dividerContainer}>
            <View style={styles.line} />
            <Text style={styles.or}>or</Text>
            <View style={styles.line} />
          </View>

          {/* GOOGLE */}
          <TouchableOpacity style={styles.googleButton}>
            <Text style={styles.googleIcon}>G</Text>

            <Text style={styles.googleText}>Continue with Google</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF9ED",
  },

  keyboard: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },

  card: {
    width: "100%",
    maxWidth: 430,
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    paddingHorizontal: 28,
    paddingVertical: 36,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.08,
    shadowRadius: 25,
    elevation: 8,
  },

  logoContainer: {
    alignItems: "center",
    marginBottom: 32,
  },

  logoImage: {
    width: 240,
    height: 110,
    marginBottom: 4,
  },

  tagline: {
    marginTop: 2,
    fontSize: 10,
    letterSpacing: 2,
    color: "#858585",
  },

  title: {
    textAlign: "center",
    fontSize: 27,
    fontWeight: "700",
    color: "#111111",
    marginBottom: 6,
  },

  subtitle: {
    textAlign: "center",
    fontSize: 15,
    color: "#858585",
    marginBottom: 28,
  },

  inputContainer: {
    height: 58,
    borderWidth: 1,
    borderColor: "#E3E3E3",
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 14,
    backgroundColor: "#FFFFFF",
  },

  icon: {
    fontSize: 18,
    width: 32,
  },

  input: {
    flex: 1,
    fontSize: 16,
    color: "#111111",
  },

  eye: {
    fontSize: 20,
    color: "#929292",
  },

  forgotContainer: {
    alignItems: "flex-end",
    marginBottom: 24,
  },

  forgot: {
    color: "#E89A00",
    fontSize: 14,
    fontWeight: "500",
  },

  loginButton: {
    height: 58,
    borderRadius: 15,
    backgroundColor: "#FFB82E",
    alignItems: "center",
    justifyContent: "center",
  },

  loginText: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111111",
  },

  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 25,
  },

  line: {
    flex: 1,
    height: 1,
    backgroundColor: "#E5E5E5",
  },

  or: {
    marginHorizontal: 14,
    color: "#999999",
  },

  googleButton: {
    height: 58,
    borderWidth: 1,
    borderColor: "#E3E3E3",
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  googleIcon: {
    fontSize: 20,
    fontWeight: "700",
    color: "#4285F4",
    marginRight: 12,
  },

  googleText: {
    fontSize: 16,
    fontWeight: "500",
    color: "#222222",
  },
});
