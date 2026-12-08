import { StyleSheet, Text, View } from 'react-native'
import React from 'react'
import { useNavigation } from '@react-navigation/native'
import BackButton from './backButton';
import { hp } from '../helpers/common';
import { theme } from '../theme/theme';

const Header = ({title, showBackButton = false, mb=10}) => {
    const navigation = useNavigation();
    
    return (
    <View style={[styles.container, {marginBottom:mb}]}>
    {
        showBackButton && (
            <View style={styles.backButton}>
                <BackButton navigation={navigation}/>
                </View>
        )
    }
      <Text style={styles.title}>{title || ""}</Text>
    </View>
  )
}

export default Header

const styles = StyleSheet.create({
    container:{
        flexDirection: 'row',
        justifyContent:'center',
        alignItems:'center',
        marginTop: 5,
        gap:10,
    },
    title:{
        fontSize: hp(2.7),
        fontWeight: theme.fonts.semibold,
        color: theme.colors.textDark
    },
    backButton:{
       position: 'absolute',
       left: 0,
    }
})