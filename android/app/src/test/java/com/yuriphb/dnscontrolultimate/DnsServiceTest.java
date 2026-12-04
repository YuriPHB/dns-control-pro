package com.yuriphb.dnscontrolultimate;

import org.junit.Test;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import static org.junit.Assert.*;

public class DnsServiceTest {
    private static byte[] query(String name) throws Exception {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        output.write(new byte[]{0x12,0x34,0x01,0x00,0x00,0x01,0,0,0,0,0,0});
        for (String part:name.split("\\.")) {
            byte[] raw = part.getBytes(StandardCharsets.US_ASCII);
            output.write(raw.length);
            output.write(raw);
        }
        output.write(new byte[]{0,0,1,0,1});
        return output.toByteArray();
    }

    @Test public void parseValidDnsQuestion() throws Exception {
        byte[] packet = query("www.example.com");
        DnsService.DnsQuestion parsed = DnsService.parseQuestion(packet);
        assertNotNull(parsed);
        assertEquals("www.example.com", parsed.name);
        assertEquals(packet.length, parsed.end);
    }

    @Test public void blockedResponseKeepsIdAndIsNxdomain() throws Exception {
        byte[] packet = query("ads.doubleclick.net");
        DnsService.DnsQuestion parsed = DnsService.parseQuestion(packet);
        byte[] response = DnsService.errorResponse(packet, parsed.end, 3);
        assertEquals(0x12, response[0] & 255);
        assertEquals(0x34, response[1] & 255);
        assertEquals(3, response[3] & 15);
        assertTrue((response[2] & 0x80) != 0);
        assertEquals(0, response[7]);
    }

    @Test public void malformedQuestionRejected() {
        assertNull(DnsService.parseQuestion(new byte[]{1,2,3}));
    }
}
