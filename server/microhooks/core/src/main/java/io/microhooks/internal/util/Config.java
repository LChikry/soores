package io.microhooks.internal.util;

import java.io.InputStream;
import java.util.Properties;

import io.microhooks.internal.EventConsumer;
import io.microhooks.internal.EventProducer;
import io.microhooks.internal.NoSupportedBrokerException;

public class Config {

    private static EventProducer eventProducer = null;
    private static EventConsumer eventConsumer = null;
    private static String brokerCluster = Defaults.BROKER_CLUSTER;
    private static String serviceName = Defaults.SERVICE_NAME;

    private static boolean initialized = false;

    // Runs once, on first use: an entity may be saved before the container is ready (a startup runner).
    // microhooks.* comes from application.properties on the classpath (also inside a jar, unlike the source folder),
    // and an environment variable or system property wins, so a container or a test can point at its own broker.
    public static synchronized void init() {
        if (initialized) {
            return;
        }
        initialized = true;
        Properties file = new Properties();
        try (InputStream in = Config.class.getClassLoader().getResourceAsStream("application.properties")) {
            if (in != null) {
                file.load(in);
            }
        } catch (Exception ex) {
            ex.printStackTrace();
        }
        serviceName = setting(file, "microhooks.service.name", "MICROHOOKS_SERVICE_NAME", serviceName);
        brokerCluster = setting(file, "microhooks.broker.cluster", "MICROHOOKS_BROKER_CLUSTER", brokerCluster);

        initBrokerType();

    }

    private static String setting(Properties file, String key, String env, String fallback) {
        return System.getProperty(key, System.getenv().getOrDefault(env, file.getProperty(key, fallback))).trim();
    }

    private static void initBrokerType() {
        Class<?> producerClass = null;
        Class<?> consumerClass = null;
        boolean found = false;
        try {
            producerClass = Class.forName("io.microhooks.brokers.kafka.KafkaEventProducer");
            consumerClass = Class.forName("io.microhooks.brokers.kafka.KafkaEventConsumer");
            found = true;
        } catch (Exception e) {
            try {
                producerClass = Class.forName("io.microhooks.brokers.rabbitmq.RabbitMQEventProducer");
                consumerClass = Class.forName("io.microhooks.brokers.rabbitmq.RabbitMQEventConsumer");
                found = true;
            } catch (Exception ex) {
                try {
                    producerClass = Class.forName("io.microhooks.brokers.rocketmq.RocketMQEventProducer");
                    consumerClass = Class.forName("io.microhooks.brokers.rocketmq.RocketMQEventConsumer");
                    Class.forName("io.microhooks.brokers.rocketmq.RocketMQEventConsumer");
                    found = true;
                } catch (Exception exx) {
                }
            }
        }
        try {
            if (found) {
                eventProducer = (EventProducer) producerClass.getDeclaredConstructor(String.class).newInstance(brokerCluster);
                eventConsumer = (EventConsumer) consumerClass.getDeclaredConstructor(String.class).newInstance(brokerCluster);
                return;
            }
        } catch (Exception ex) {
        }

        throw new NoSupportedBrokerException();
    }

    public static String getServiceName() {
        init();
        return serviceName;
    }

    public static String getBrokerCluster() {
        init();
        return brokerCluster;
    }

    public static EventProducer getEventProducer() throws Exception {
        init();
        return eventProducer;
    }

    public static EventConsumer getEventConsumer() throws Exception {
        init();
        return eventConsumer;
    }

}
