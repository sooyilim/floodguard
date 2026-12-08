import { StyleSheet, Text, TextInput, View } from "react-native";
import React from "react";
import { theme } from "../theme/theme";
import { hp } from "../helpers/common";

const Input = (props) => {
    return (
        //props.containerStyles - allow adding custom styles to the input container
        <View style={[styles.container, props.containerStyles && props.containerStyles]}>
            {
                //props.icon - if an icon is passed, it displayed before the input field
                props.icon && props.icon
            }
            <TextInput
            style={{flex:1}}
            placeholderTextColor={theme.colors.textLight}
            //props.inputRef - accepts a reference to directly control the input field
            ref={props.inputRef && props.inputRef}
            //{...props} - spreads any additional props like placeholder, onchangetext...
            {...props}
            />
            {/* Allow extra components (e.g., eye icon) */}
            {props.children}

        </View>
    )
}

export default Input

const styles = StyleSheet.create({
    container:{
        flexDirection: 'row',
        height: hp(7.2),
        alignItems:'center',
        justifyContent:'center',
        borderWidth: 0.4,
        borderColor: theme.colors.text,
        borderRadius: theme.radius.xxl,
        borderCurve: 'continuous',
        paddingHorizontal: 18,
        gap:12
    }
})