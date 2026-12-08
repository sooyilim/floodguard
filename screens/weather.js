import { LogBox } from "react-native";
import axios from "axios";
import {
  View,
  Text,
  StyleSheet,
  RefreshControl,
  Image,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import React, { useEffect, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import HomeScreen from "./HomeScreen";
import { FlatList } from "react-native";
import { useRoute } from "@react-navigation/native";
// Ignore the specific warning
LogBox.ignoreLogs([
  "Warning: TNodeChildrenRenderer: Support for defaultProps will be removed from function components",
  "Warning: MemoizedTNodeRenderer: Support for defaultProps will be removed from memo components",
  "Warning: TRenderEngineProvider: Support for defaultProps will be removed from function components",
]);

export const WeatherScreen = () => {
  const route = useRoute();
  const [location, setLocation] = useState(route.params?.location || null);
  const [weather, setWeather] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState(null);

  useEffect(() => {
    console.log("WeatherScreen location param:", route.params?.location);
  }, [route.params]);
  const onRefresh = () => {
    setRefreshing(true);
    // Re-fetch weather here, then setRefreshing(false)
    setRefreshing(false);
  };

  // Fetch weather when location changes
  useEffect(() => {
    if (!location) return;
    const fetchWeather = async () => {
      try {
        const WEATHER_API_KEY = process.env.EXPO_PUBLIC_WEATHER_API_KEY;
        const url = `https://api.weatherapi.com/v1/forecast.json?key=${WEATHER_API_KEY}&q=${location.latitude},${location.longitude}&days=3`;
        const response = await axios.get(url);
        setWeather({
          ...response.data.current,
          icon: `https:${response.data.current.condition.icon}`,
          conditionText: response.data.current.condition.text,
          name: response.data.location.name,
          region: response.data.location.region,
          datetime: response.data.location.localtime,
          lastUpdated: response.data.current.last_updated,
          temperature: {
            value: response.data.current.temp_c,
            unit: "°C",
          },
          feelslike: response.data.current.feelslike_c,
          humidity: response.data.current.humidity,
          wind: response.data.current.wind_kph,
          cloud: response.data.current.cloud,
          uv: response.data.current.uv,
          precip: response.data.current.precip_mm + "mm",
        });

        setForecast(
          response.data.forecast.forecastday
        );
      } catch (error) {
        console.log(
          "Weather API error:",
          error.response?.data || error.message
        );
      }
    };
    fetchWeather();
  }, [location]);

  return (
    <FlatList
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      ListHeaderComponent={() => (
        <>
          {/* Weather Section */}
          {weather && (
            <View style={styles.weatherModernCard}>
              <View style={styles.weatherTopRow}>
                <Image
                  source={{ uri: weather.icon }}
                  style={styles.weatherIconModern}
                />

                <View style={styles.weatherTempBlock}>
                  <Text style={styles.weatherLocation}>
                    {weather.name},{weather.region}
                  </Text>
                  <Text style={styles.weatherTempText}>
                    {weather.temperature.value}
                    {weather.temperature.unit}
                  </Text>

                  <Text style={styles.weatherConditionText}>
                    {weather.conditionText}
                  </Text>
                  <Text style={styles.weatherFeelsLike}>
                    Feels like {weather.feelslike}°C
                  </Text>
                </View>
              </View>
              <View style={styles.weatherInfoRow}>
                <View style={styles.weatherInfoItem}>
                  <MaterialCommunityIcons
                    name="water-percent"
                    size={20}
                    color="#38bdf8"
                  />
                  <Text style={styles.weatherInfoLabel}>Humidity</Text>
                  <Text style={styles.weatherInfoValue}>
                    {weather.humidity}%
                  </Text>
                </View>
                <View style={styles.weatherInfoItem}>
                  <MaterialCommunityIcons
                    name="weather-windy"
                    size={20}
                    color="#6366f1"
                  />
                  <Text style={styles.weatherInfoLabel}>Wind</Text>
                  <Text style={styles.weatherInfoValue}>
                    {weather.wind} kph
                  </Text>
                </View>
                <View style={styles.weatherInfoItem}>
                  <MaterialCommunityIcons
                    name="cloud-outline"
                    size={20}
                    color="#a3e635"
                  />
                  <Text style={styles.weatherInfoLabel}>Cloud</Text>
                  <Text style={styles.weatherInfoValue}>{weather.cloud}%</Text>
                </View>
                <View style={styles.weatherInfoItem}>
                  <MaterialCommunityIcons
                    name="weather-pouring"
                    size={20}
                    color="#facc15"
                  />
                  <Text style={styles.weatherInfoLabel}>Precipitation</Text>
                  <Text style={styles.weatherInfoValue}>{weather.precip}</Text>
                </View>
              </View>
              <Text style={styles.weatherTimeText}>
                Last updated:{" "}
                {weather.datetime
                  ? new Date(weather.lastUpdated).toLocaleString()
                  : new Date().toLocaleString()}
              </Text>
            </View>
          )}

          <Text style={styles.forecastTitle}>3-Day Forecast</Text>
          <ScrollView contentContainerStyle={styles.forecastScrollContainer}>
            {forecast?.map((day, index) => (
              <View key={day.date}>
                <View style={styles.overallForecast}>
                  <View style={styles.forecastItem}>
                    <View style={styles.topAndDetails}>
                      <View style={styles.forecastTopRow}>
                        <Image
                          source={{ uri: `https:${day.day.condition.icon}` }}
                          style={styles.forecastIcon}
                        />
                        <Text style={styles.forecastCondition}>
                          {day.day.condition.text}
                        </Text>
                        <Text style={styles.forecastTemp}>
                          <Text style={{ fontWeight: "600" }}>H : </Text>
                          {day.day.maxtemp_c}°C{"\n"}
                          <Text style={{ fontWeight: "600" }}>L : </Text>
                          {day.day.mintemp_c}°C
                        </Text>
                      </View>

                      <View style={styles.forecastDetails}>
                        <Text style={styles.forecastDate}>
                          {new Date(day.date).toLocaleDateString(undefined, {
                            weekday: "short",
                          })}
                        </Text>
                        <Text style={styles.forecastHumidityandWind}>
                          Humidity: {day.day.avghumidity}%{"\n"}
                          Wind: {day.day.maxwind_kph} km/h{"\n"}
                          Precipitation: {day.day.totalprecip_mm} mm
                        </Text>
                        <Text style={styles.forecastRain}>
                          Chance of Rain:{" "}
                          <Text style={{ fontWeight: "900" }}>
                            {parseFloat(day.day.daily_chance_of_rain).toFixed(
                              1
                            )}
                            % {"\n"}
                          </Text>
                          <TouchableOpacity
                            onPress={() =>
                              setSelectedDayIndex(
                                index === selectedDayIndex ? null : index
                              )
                            }
                          >
                            <Text style={styles.hourlyForecast}>
                              Hourly Forecast
                              {/* Toggle Icon */}
                              <MaterialCommunityIcons
                                name={
                                  selectedDayIndex === index
                                    ? "chevron-up"
                                    : "chevron-down"
                                }
                                size={20}
                                color="#ff0000"
                              />
                            </Text>
                          </TouchableOpacity>
                        </Text>
                      </View>
                    </View>
                    <View>
                      {/* Nested Hourly Forecast */}
                      {selectedDayIndex === index && (
                        <View style={styles.hourlyContainer}>
                          <Text style={styles.hourlyTitle}>
                            Hourly Forecast
                          </Text>
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                          >
                            {day.hour?.map((hour, idx) => (
                              <View key={idx} style={styles.hourBlock}>
                                <Text style={styles.hourTime}>
                                  {new Date(hour.time).getHours()}:00
                                </Text>
                                <Image
                                  source={{
                                    uri: `https:${hour.condition.icon}`,
                                  }}
                                  style={styles.hourIcon}
                                />
                                <Text style={styles.hourTemp}>
                                  {hour.temp_c}°C
                                </Text>
                                <Text style={styles.hourRain}>
                                  {hour.chance_of_rain}% rain
                                </Text>
                              </View>
                            ))}
                          </ScrollView>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              </View>
            ))}
          </ScrollView>
        </>
      )}
    />
  );
};

const styles = StyleSheet.create({
  weatherContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    margin: 16,
    padding: 16,
    flexDirection: "column",
    alignItems: "flex-start",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  weatherModernCard: {
    backgroundColor: "#f9fafb",
    borderRadius: 18,
    margin: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  weatherTopRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    marginLeft: 5,
  },
  weatherIconModern: {
    width: 70,
    height: 70,
    marginRight: 18,
  },
  weatherTempBlock: {
    flexDirection: "column",
    alignItems: "flex-start",
    marginTop: 10,
    marginBottom: 10,
  },
  weatherTempText: {
    fontSize: 38,
    fontWeight: "bold",
    color: "#000000",
    marginBottom: 3,
  },
  weatherUnitText: {
    fontSize: 18,
    color: "#6366f1",
    marginBottom: 2,
  },
  weatherConditionText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#1e293b",
    marginBottom: 3,
  },
  weatherLocation: {
    fontSize: 18,
    fontWeight: "300",
    color: "#1e293b",
    marginBottom: 2,
  },
  weatherFeelsLike: {
    fontSize: 14,
    color: "#64748b",
    marginBottom: 2,
  },
  weatherInfoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
    marginBottom: 8,
  },
  weatherInfoItem: {
    alignItems: "center",
    flex: 1,
  },
  weatherInfoLabel: {
    fontSize: 13,
    color: "#64748b",
    marginTop: 2,
  },
  weatherInfoValue: {
    fontSize: 15,
    fontWeight: "600",
    color: "#334155",
    marginTop: 2,
  },
  weatherLastUpdated: {
    fontSize: 12,
    color: "#9ca3af",
    marginTop: 8,
    width: "100%",
    textAlign: "right",
  },
  weatherTimeText: {
    fontSize: 12,
    color: "#94a3b8",
    textAlign: "right",
    marginTop: 8,
  },
  forecastTitle: {
    fontSize: 18,
    fontWeight: "400",
    color: "#1e293b",
    marginTop: 30,
    marginBottom: 10,
    marginLeft: 25,
  },
  overallForecast: {
    flexDirection: "column",
  },
  topAndDetails: {
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-start",
  },
  forecastItem: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    // borderLeftWidth: 4,
    // borderLeftColor: "#60a5fa",
  },
  forecastTopRow: {
    backgroundColor: "#ffffff",
    justifyContent: "center",
    alignSelf: "center",
    marginLeft: 10,
  },
  forecastDate: {
    fontSize: 18,
    color: "#4b5563",
    marginBottom: 4,
    flex: 1,
    fontWeight: "700",
  },
  forecastIcon: {
    width: 70,
    height: 70,
    alignSelf: "center",
  },
  forecastDetails: {
    flex: 2,
    alignItems: "flex-start",
    padding: 14,
    marginLeft: 15,
    borderRadius: 5,
    backgroundColor: "#f3f4f6",
  },
  forecastTemp: {
    fontSize: 14,
    fontWeight: "300",
    color: "#111827",
    marginTop: 4,
    // marginLeft: 15,
    textAlign: "center",
  },
  forecastHumidityandWind: {
    fontSize: 14,
    fontWeight: "300",
    color: "#111827",
    marginTop: 4,
  },
  hourlyForecast: {
    fontSize: 14,
    fontWeight: "400",
    color: "#000000",
    marginTop: 20,
  },
  forecastRain: {
    fontSize: 15,
    color: "#2563eb",
    marginTop: 8,
  },
  forecastCondition: {
    fontSize: 13,
    fontWeight: "500",
    color: "#6b7280",
    textAlign: "center",
    marginTop: 10,
    marginBottom: 10,
  },
  statsTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1f2937",
    marginLeft: 16,
    marginTop: 16,
    marginBottom: 8,
  },
  forecastScrollContainer: {
    paddingHorizontal: 12,
    paddingBottom: 3,
    marginLeft: 16,
    marginRight: 16,
  },
  statCardWeather: {
    backgroundColor: "#e0f7fa",
    borderRadius: 24,
    width: 180,
    height: 180,
    marginRight: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  statWeatherIcon: {
    width: 56,
    height: 56,
    marginBottom: 10,
  },
  statWeatherMain: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0284c7",
    marginBottom: 4,
  },
  statWeatherLabel: {
    fontSize: 16,
    color: "#64748b",
  },
  statCardRisk: {
    backgroundColor: "#e7fbe7",
    borderRadius: 24,
    width: 180,
    height: 180,
    marginRight: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  statRiskMain: {
    fontSize: 32,
    fontWeight: "700",
    color: "#16a34a",
    marginTop: 8,
    marginBottom: 4,
  },
  statRiskLabel: {
    fontSize: 16,
    color: "#64748b",
  },
  hourlyContainer: {
    marginBottom: 2,
    marginTop: 20,
    marginHorizontal: 8,
    padding: 12,
    backgroundColor: "#f1f5f9",
    borderRadius: 12,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  hourlyTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 8,
    color: "#1e293b",
  },
  hourBlock: {
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 10,
    backgroundColor: "#f1f5f9",
    borderRadius: 12,
    width: 100,
    marginRight: 12,
  },

  hourTime: {
    fontSize: 14,
    color: "#334155",
  },
  hourIcon: {
    width: 40,
    height: 40,
    marginVertical: 6,
  },
  hourTemp: {
    fontWeight: "bold",
    fontSize: 16,
    color: "#111827",
  },
  hourRain: {
    fontSize: 12,
    color: "#3b82f6",
  },
});

export default HomeScreen;
