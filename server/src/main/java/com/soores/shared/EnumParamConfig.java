package com.soores.shared;

import java.util.Locale;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.core.convert.converter.ConverterFactory;
import org.springframework.format.FormatterRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

// Enums in paths and query parameters match whatever the case: /votes/resource/ID and /votes/RESOURCE/ID are the same.
@Configuration
public class EnumParamConfig implements WebMvcConfigurer {

    @Override
    public void addFormatters(FormatterRegistry registry) {
        registry.addConverterFactory(new CaseInsensitiveEnums());
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private static final class CaseInsensitiveEnums implements ConverterFactory<String, Enum> {
        @Override
        public <T extends Enum> Converter<String, T> getConverter(Class<T> type) {
            return source -> {
                String value = source.trim();
                if (value.isEmpty()) return null;
                for (T constant : type.getEnumConstants()) {
                    if (constant.name().equalsIgnoreCase(value)) return constant;
                }
                return (T) Enum.valueOf(type, value.toUpperCase(Locale.ROOT)); // fails with the usual 400
            };
        }
    }
}
