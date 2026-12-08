import { View, Text, TouchableOpacity } from 'react-native'
import React from 'react'
import {ChevronLeftIcon} from 'react-native-heroicons/outline'
import { useNavigation } from '@react-navigation/native'

export default function BackButton() {
    const navigation =  useNavigation();
  return (
    <TouchableOpacity onPress={() => navigation.goBack()}className="h-9 w-9">
        <ChevronLeftIcon size="28"/>
    </TouchableOpacity>
  )
}